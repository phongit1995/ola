package vip

import (
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"ola-chat-server/internal/apperr"
	"ola-chat-server/internal/constants"
	"ola-chat-server/internal/models"
	"ola-chat-server/internal/modules/notification"
	"ola-chat-server/internal/modules/relationships"
	"ola-chat-server/internal/modules/setting"
	"ola-chat-server/internal/modules/user"
	"ola-chat-server/internal/services"
	"ola-chat-server/internal/transport/websocket"
	"ola-chat-server/internal/utils"

	"github.com/google/uuid"
	"go.uber.org/zap"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var (
	ErrVipNotFound        = errors.New("vip icon not found")
	ErrVipNotOwned        = errors.New("vip does not belong to you")
	ErrVipLocked          = errors.New("vip is locked")
	ErrVipNotTransferable = utils.NewHTTPErrorWithCode(http.StatusForbidden, "vip icon is locked and cannot be transferred", ErrorCodeVipNotTransferable)
	ErrVipIconExpired     = utils.NewHTTPErrorWithCode(http.StatusGone, "vip icon has expired", ErrorCodeVipIconExpired)
	ErrVipExpiryInPast    = utils.NewHTTPErrorWithCode(http.StatusBadRequest, "expiry must be in the future", ErrorCodeVipExpiryInPast)
	ErrVipExpiryKindFixed = utils.NewHTTPErrorWithCode(http.StatusBadRequest, "cannot switch between permanent and timed", ErrorCodeVipExpiryKindFixed)
	ErrVipInUse           = errors.New("vip is in use")
	ErrWrongPassword      = errors.New("invalid transfer password")
	ErrVipExpired         = errors.New("vip membership expired")
	ErrPrivateStore       = errors.New("vip store is private")
	ErrCannotTransferSelf = errors.New("cannot transfer to yourself")
	ErrUserNotFound       = apperr.ErrUserNotFound
	ErrPackageNotFound    = errors.New("vip package not found")
	ErrReceiverNotFound   = errors.New("receiver not found")
	ErrCannotGiftSelf     = errors.New("cannot gift to yourself")
	ErrShopItemNotFound   = errors.New("vip shop item not found")
	ErrShopTypeExists     = errors.New("vip already in shop")
	ErrBlockedGift        = errors.New("cannot gift to blocked user")
	ErrBlockedTransfer    = errors.New("cannot transfer vip to a blocked user")

	ErrDayTransferDisabled    = utils.NewHTTPErrorWithCode(http.StatusForbidden, "vip day transfer is disabled", ErrorCodeDayTransferOff)
	ErrDayTransferInvalidDays = utils.NewHTTPErrorWithCode(http.StatusBadRequest, "invalid vip day transfer amount", ErrorCodeDayTransferDays)
	ErrDayTransferNotEnough   = utils.NewHTTPErrorWithCode(http.StatusBadRequest, "not enough vip days to transfer", ErrorCodeDayTransferBalance)
	ErrDayTransferRateChanged = utils.NewHTTPErrorWithCode(http.StatusConflict, "vip day transfer rate changed", ErrorCodeDayTransferRate)
)

type Service struct {
	repo      *Repository
	relRepo   *relationships.Repository
	userCache *user.CacheService
	cache     *services.CacheService
	wsServer  *websocket.Server
	notifSvc  *notification.Service
	settings  *setting.Service
	logger    *zap.SugaredLogger
}

func NewService(repo *Repository, relRepo *relationships.Repository, userCache *user.CacheService, cache *services.CacheService, wsServer *websocket.Server, notifSvc *notification.Service, settings *setting.Service, logger *zap.SugaredLogger) *Service {
	return &Service{
		repo:      repo,
		relRepo:   relRepo,
		userCache: userCache,
		cache:     cache,
		wsServer:  wsServer,
		notifSvc:  notifSvc,
		settings:  settings,
		logger:    logger.Named("[vip_service]"),
	}
}

func parseTypeID(vipUsed *string) *int16 {
	if vipUsed == nil || *vipUsed == "" {
		return nil
	}
	n, err := strconv.Atoi(*vipUsed)
	if err != nil {
		return nil
	}
	v := int16(n)
	return &v
}

func remainingDays(end *time.Time) *int {
	if end == nil {
		return nil
	}
	now := time.Now()
	if !end.After(now) {
		return nil
	}
	d := daysUntilCeil(now, *end)
	return &d
}

func toVipItem(item *models.UserVipIcon, activeInstance *uuid.UUID) VipItem {
	using := activeInstance != nil && *activeInstance == item.ID
	return VipItem{
		InstanceID: item.ID.String(),
		TypeID:     item.VipIconID,
		IsLocked:   item.IsLocked,
		IsUsing:    using,
		Source:     item.Source,
		AcquiredAt: item.AcquiredAt.Format(time.RFC3339),
		Locked:     item.Locked,
		ExpiresAt:  utils.FormatOptionalRFC3339(item.ExpiresAt),
	}
}

func clearUsedFields() map[string]interface{} {
	return map[string]interface{}{
		"vip_used":             nil,
		"vip_used_instance_id": nil,
		"vip_used_expires_at":  nil,
	}
}

func (s *Service) ClearExpiredUsed(u *models.User, now time.Time) {
	if !u.VipUsedExpired(now) {
		return
	}
	if err := s.repo.ClearExpiredUsed(u.ID, now); err != nil {
		s.logger.Warnw("Failed to clear expired vip icon", "user_id", u.ID, "error", err.Error())
		return
	}
	u.VipUsed = nil
	u.VipUsedInstanceID = nil
	u.VipUsedExpiresAt = nil
	s.invalidate(u.ID)
}

func (s *Service) invalidate(userID uuid.UUID) {
	if err := s.userCache.InvalidateUser(userID); err != nil {
		s.logger.Warnw("Failed to invalidate user cache after vip change", "user_id", userID, "error", err.Error())
	}
}

func (s *Service) GetStore(viewerID, targetID uuid.UUID, q StoreQuery) (*StoreResponse, error) {
	target, err := s.repo.GetUser(targetID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrUserNotFound
		}
		return nil, err
	}

	privacy, err := s.repo.GetVipStorePrivacy(targetID)
	if err != nil {
		return nil, err
	}

	if viewerID != targetID {
		switch privacy {
		case 2:
			return nil, ErrPrivateStore
		case 1:
			ok, err := s.repo.AreFriends(viewerID, targetID)
			if err != nil {
				return nil, err
			}
			if !ok {
				return nil, ErrPrivateStore
			}
		}
	}

	now := time.Now()
	listAt := utils.PageAsOf(q.AsOf, now)
	if q.Offset == 0 {
		listAt = now
	}
	activeSort := int16(-1)
	if sortType := parseTypeID(target.ActiveVipUsed(listAt)); sortType != nil {
		activeSort = *sortType
	}
	sortInstance := target.ActiveVipUsedInstanceID(listAt)

	if viewerID == targetID && q.Offset == 0 {
		s.ClearExpiredUsed(target, now)
	}
	active := parseTypeID(target.ActiveVipUsed(now))

	filter := IconListFilter{Now: listAt}
	if q.Transferable && viewerID == targetID {
		filter.TransferableOnly = true
		filter.ExcludeID = target.ActiveVipUsedInstanceID(now)
	}
	total, err := s.repo.CountByUser(targetID, filter)
	if err != nil {
		return nil, err
	}

	items, err := s.repo.ListByUserPaged(targetID, activeSort, sortInstance, filter, q.Limit, q.Offset)
	if err != nil {
		return nil, err
	}

	out := make([]VipItem, 0, len(items))
	for i := range items {
		out = append(out, toVipItem(&items[i], target.ActiveVipUsedInstanceID(now)))
	}

	resp := &StoreResponse{
		UserID:       targetID.String(),
		ActiveTypeID: active,
		Days:         remainingDays(target.VipEndTime),
		Privacy:      privacy,
		Total:        int(total),
		Limit:        q.Limit,
		Offset:       q.Offset,
		AsOf:         listAt.UTC().Format(time.RFC3339Nano),
		Items:        out,
	}
	if target.VipEndTime != nil {
		t := target.VipEndTime.Format(time.RFC3339)
		resp.VipEndTime = &t
	}
	return resp, nil
}

func (s *Service) ownedInstance(userID, instanceID uuid.UUID) (*models.UserVipIcon, error) {
	item, err := s.repo.FindInstance(instanceID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrVipNotFound
		}
		return nil, err
	}
	if item.UserID != userID {
		return nil, ErrVipNotOwned
	}
	return item, nil
}

func (s *Service) Use(userID, instanceID uuid.UUID) error {
	changed, err := s.repo.UseIcon(userID, instanceID, time.Now())
	if err != nil {
		return err
	}
	if changed {
		s.invalidate(userID)
	}
	return nil
}

func (s *Service) SetLock(userID, instanceID uuid.UUID, locked bool) error {
	if _, err := s.ownedInstance(userID, instanceID); err != nil {
		return err
	}
	return s.repo.SetLocked(instanceID, locked)
}

func (s *Service) Delete(userID, instanceID uuid.UUID) (int, error) {
	item, err := s.ownedInstance(userID, instanceID)
	if err != nil {
		return 0, err
	}
	if item.IsLocked {
		return 0, ErrVipLocked
	}
	deleted, rewardDays, err := s.deleteOwnIcons(userID, []uuid.UUID{instanceID})
	if err != nil {
		return 0, err
	}
	if deleted == 0 {
		return 0, ErrVipNotFound
	}
	return rewardDays, s.clearActiveIfGone(userID, instanceID, item.VipIconID)
}

func (s *Service) deleteOwnIcons(userID uuid.UUID, ids []uuid.UUID) (int, int, error) {
	cfg, err := s.settings.GetVipDeleteReward()
	if err != nil {
		return 0, 0, err
	}
	deleted, rewardDays, err := s.repo.DeleteOwnIcons(userID, ids, cfg.Days)
	if err != nil {
		return 0, 0, err
	}
	if rewardDays > 0 {
		s.invalidate(userID)
	}
	return deleted, rewardDays, nil
}

func (s *Service) AdminDelete(userID, instanceID uuid.UUID) error {
	if _, err := s.ownedInstance(userID, instanceID); err != nil {
		return err
	}
	if err := s.repo.SoftDelete(instanceID); err != nil {
		return err
	}
	return s.clearActive(userID, instanceID)
}

func (s *Service) clearActive(userID, instanceID uuid.UUID) error {
	u, err := s.repo.GetUser(userID)
	if err != nil {
		return err
	}
	if u.VipUsedInstanceID == nil || *u.VipUsedInstanceID != instanceID {
		return nil
	}
	if err := s.repo.UpdateUserFields(userID, clearUsedFields()); err != nil {
		return err
	}
	s.invalidate(userID)
	return nil
}

func (s *Service) BatchDelete(userID uuid.UUID, instanceIDs []uuid.UUID) (int, int, error) {
	if len(instanceIDs) == 0 {
		return 0, 0, nil
	}
	u, err := s.repo.GetUser(userID)
	if err != nil {
		return 0, 0, err
	}
	items, err := s.repo.FindInstances(instanceIDs)
	if err != nil {
		return 0, 0, err
	}
	if len(items) != len(instanceIDs) {
		return 0, 0, ErrVipNotFound
	}
	for i := range items {
		if items[i].UserID != userID {
			return 0, 0, ErrVipNotOwned
		}
		if items[i].IsLocked {
			return 0, 0, ErrVipLocked
		}
		if u.VipUsedInstanceID != nil && *u.VipUsedInstanceID == items[i].ID {
			return 0, 0, ErrVipInUse
		}
	}
	return s.deleteOwnIcons(userID, instanceIDs)
}

func (s *Service) Transfer(userID, instanceID, toUserID uuid.UUID, password string) error {
	if toUserID == userID {
		return ErrCannotTransferSelf
	}
	exists, err := s.repo.UserExists(toUserID)
	if err != nil {
		return err
	}
	if !exists {
		return ErrUserNotFound
	}

	sender, err := s.repo.GetUser(userID)
	if err != nil {
		return err
	}
	if bcrypt.CompareHashAndPassword([]byte(sender.Password), []byte(password)) != nil {
		return ErrWrongPassword
	}
	blocked, err := s.relRepo.IsBlockedEither(userID, toUserID)
	if err != nil {
		return err
	}
	if blocked {
		return ErrBlockedTransfer
	}

	vipIconID, err := s.repo.Transfer(TransferParams{
		InstanceID: instanceID,
		FromUserID: userID,
		ToUserID:   toUserID,
		Now:        time.Now(),
	})
	if err != nil {
		return err
	}
	s.notifSvc.Create(toUserID, &userID, models.AppNotificationVipReceived, nil, models.AppNotificationTransfer{VipTypeID: vipIconID}.Preview())
	return nil
}

func (s *Service) clearActiveIfGone(userID, instanceID uuid.UUID, typeID int16) error {
	u, err := s.repo.GetUser(userID)
	if err != nil {
		return err
	}
	if u.VipUsedInstanceID == nil || *u.VipUsedInstanceID != instanceID {
		return nil
	}
	replacement, err := s.repo.FindOneOfTypeExcluding(userID, typeID, instanceID, time.Now())
	if err != nil {
		return err
	}
	fields := clearUsedFields()
	if replacement != nil {
		fields = map[string]interface{}{
			"vip_used_instance_id": replacement.ID,
			"vip_used_expires_at":  replacement.ExpiresAt,
		}
	}
	if err := s.repo.UpdateUserFields(userID, fields); err != nil {
		return err
	}
	s.invalidate(userID)
	return nil
}

func (s *Service) SetPrivacy(userID uuid.UUID, privacy int16) error {
	if err := s.repo.SetVipStorePrivacy(userID, privacy); err != nil {
		return err
	}
	key := fmt.Sprintf(constants.CacheKeyUserSettings, userID)
	if err := s.cache.Delete(key); err != nil {
		s.logger.Warnw("failed to invalidate user settings cache", "user_id", userID, "error", err.Error())
	}
	return nil
}

func (s *Service) AdminUpdateIcon(userID, instanceID uuid.UUID, locked bool, expiresAt *time.Time) (*models.UserVipIcon, error) {
	item, err := s.ownedInstance(userID, instanceID)
	if err != nil {
		return nil, err
	}
	if (item.ExpiresAt == nil) != (expiresAt == nil) {
		return nil, ErrVipExpiryKindFixed
	}
	if expiresAt != nil {
		if !expiresAt.After(time.Now()) {
			return nil, ErrVipExpiryInPast
		}
		locked = true
	}
	if err := s.repo.AdminUpdateIcon(userID, instanceID, locked, expiresAt, time.Now()); err != nil {
		return nil, err
	}
	s.invalidate(userID)
	item.Locked = locked
	item.ExpiresAt = expiresAt
	return item, nil
}
