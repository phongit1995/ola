package adminuser

import (
	"errors"
	"fmt"
	"ola-chat-server/internal/apperr"
	"ola-chat-server/internal/models"
	"ola-chat-server/internal/modules/auth"
	"ola-chat-server/internal/modules/moderation"
	"ola-chat-server/internal/modules/session"
	"ola-chat-server/internal/modules/user"
	"ola-chat-server/internal/modules/vip"
	"ola-chat-server/internal/services"
	"ola-chat-server/internal/utils"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"go.uber.org/zap"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

const (
	usernameMinLen = 2
	usernameMaxLen = 20
	passwordMinLen = 6
	passwordMaxLen = 20
)

type Service struct {
	repo       *Repository
	userRepo   *user.Repository
	authRepo   *auth.Repository
	cache      *services.CacheService
	vipService *vip.Service
	vipRepo    *vip.Repository
	moderation *moderation.Service
	sessions   *session.Service
	logger     *zap.SugaredLogger
}

func NewService(repo *Repository, userRepo *user.Repository, authRepo *auth.Repository, cache *services.CacheService, vipService *vip.Service, vipRepo *vip.Repository, moderationService *moderation.Service, sessions *session.Service, logger *zap.SugaredLogger) *Service {
	return &Service{
		repo:       repo,
		userRepo:   userRepo,
		authRepo:   authRepo,
		cache:      cache,
		vipService: vipService,
		vipRepo:    vipRepo,
		moderation: moderationService,
		sessions:   sessions,
		logger:     logger.Named("[admin_user_service]"),
	}
}

func (s *Service) Violations(id uuid.UUID) (*ViolationSummary, error) {
	if _, err := s.userRepo.FindByID(id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}
	return s.moderation.Summary(id)
}

func (s *Service) RevokeViolation(adminID, id, violationID uuid.UUID) (*ViolationSummary, error) {
	if err := s.moderation.Revoke(adminID, id, violationID); err != nil {
		return nil, err
	}
	return s.moderation.Summary(id)
}

func (s *Service) ClearViolations(adminID, id uuid.UUID) (*ViolationSummary, error) {
	if _, err := s.userRepo.FindByID(id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}
	revoked, err := s.moderation.RevokeActive(adminID, id)
	if err != nil {
		return nil, err
	}
	s.logger.Infow("Admin cleared user violations", "user_id", id, "admin_id", adminID, "count", revoked)
	return s.moderation.Summary(id)
}

func (s *Service) List(f ListFilter) (*ListUsersResponse, error) {
	users, total, err := s.repo.List(f)
	if err != nil {
		return nil, err
	}

	items := make([]UserListItem, 0, len(users))
	for _, u := range users {
		items = append(items, UserListItem{
			ID:            u.ID.String(),
			Username:      u.Username,
			FullName:      u.FullName,
			Email:         u.Email,
			Avatar:        u.Avatar,
			Gender:        u.Gender,
			Ken:           u.Ken,
			IsVip:         isVip(u),
			IsActive:      u.IsActive,
			LockedUntil:   formatTime(u.LockedUntil),
			LockReason:    u.LockReason,
			EmailVerified: u.EmailVerified,
			CreatedAt:     u.CreatedAt.UTC().Format(time.RFC3339),
			LastLoginAt:   formatTime(u.LastLoginAt),
			DeletedAt:     formatDeletedAt(u.DeletedAt),
		})
	}

	return &ListUsersResponse{
		Items:  items,
		Total:  total,
		Limit:  f.Limit,
		Offset: f.Offset,
	}, nil
}

func (s *Service) GetByID(id uuid.UUID) (*UserDetail, error) {
	u, err := s.repo.FindByIDUnscoped(id)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}
	return toDetail(u), nil
}

func (s *Service) SetStatus(id uuid.UUID, active bool) (*UserDetail, error) {
	if _, err := s.userRepo.FindByID(id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}

	if err := s.repo.SetActive(id, active); err != nil {
		return nil, err
	}

	if !active {
		s.moderation.EndSessions(id)
	}

	s.logger.Infow("Admin updated user status", "user_id", id, "is_active", active)

	user, err := s.userRepo.FindByID(id)
	if err != nil {
		return nil, err
	}
	return toDetail(user), nil
}

func (s *Service) UpdateUsername(id uuid.UUID, username string, adminID uuid.UUID) (*UserDetail, error) {
	username = strings.ToLower(strings.TrimSpace(username))
	if len(username) < usernameMinLen || len(username) > usernameMaxLen {
		return nil, fmt.Errorf("username must be between %d and %d characters", usernameMinLen, usernameMaxLen)
	}
	if !user.IsValidUsernameFormat(username) {
		return nil, errors.New(user.UsernameFormatMessage)
	}

	taken, err := s.userRepo.UsernameTaken(username, id)
	if err != nil {
		return nil, err
	}
	if taken {
		return nil, user.ErrUsernameTaken
	}

	if err := s.repo.SetUsername(id, username, adminID); err != nil {
		return nil, err
	}

	if err := s.cache.Delete(fmt.Sprintf(user.CacheKeyUserProfile, id.String())); err != nil {
		s.logger.Warnw("Failed to invalidate user profile cache", "user_id", id, "error", err.Error())
	}

	s.logger.Infow("Admin updated username", "user_id", id, "username", username)

	u, err := s.repo.FindByIDUnscoped(id)
	if err != nil {
		return nil, err
	}
	return toDetail(u), nil
}

func (s *Service) ResetPassword(id uuid.UUID, password string) error {
	if len(password) < passwordMinLen || len(password) > passwordMaxLen {
		return fmt.Errorf("password must be between %d and %d characters", passwordMinLen, passwordMaxLen)
	}

	if _, err := s.userRepo.FindByID(id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return apperr.ErrUserNotFound
		}
		return err
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	if err := s.repo.UpdatePassword(id, string(hashed)); err != nil {
		return err
	}

	s.logger.Infow("Admin reset user password", "user_id", id)
	return nil
}

func (s *Service) ListVips(id uuid.UUID, limit, offset int) (*VipIconListResponse, error) {
	user, err := s.userRepo.FindByID(id)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}

	now := time.Now()
	total, err := s.vipRepo.CountByUser(id, vip.IconListFilter{Now: now, IncludeExpired: true})
	if err != nil {
		return nil, err
	}

	activeSort := int16(-1)
	if vipUsed := user.ActiveVipUsed(now); vipUsed != nil {
		if n, convErr := strconv.Atoi(*vipUsed); convErr == nil {
			activeSort = int16(n)
		}
	}

	items, err := s.vipRepo.ListByUserPaged(id, activeSort, user.ActiveVipUsedInstanceID(now), vip.IconListFilter{Now: now, IncludeExpired: true}, limit, offset)
	if err != nil {
		return nil, err
	}

	out := make([]VipIconItem, 0, len(items))
	for i := range items {
		activeInstance := user.ActiveVipUsedInstanceID(now)
		using := activeInstance != nil && *activeInstance == items[i].ID
		out = append(out, toVipIconItem(items[i], using))
	}

	return &VipIconListResponse{
		Items:  out,
		Total:  total,
		Limit:  limit,
		Offset: offset,
	}, nil
}

func (s *Service) GrantVip(id uuid.UUID, typeID int16, grant models.ItemGrant) (*VipIconItem, error) {
	if _, err := s.userRepo.FindByID(id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}

	now := time.Now()
	grant = grant.Normalized()
	icon := &models.UserVipIcon{
		UserID:     id,
		VipIconID:  typeID,
		Source:     "admin",
		AcquiredAt: now,
		Locked:     grant.Locked,
		ExpiresAt:  grant.ExpiresAt(now),
	}
	if err := s.vipRepo.Create(icon); err != nil {
		return nil, err
	}

	if err := s.cache.Delete(fmt.Sprintf(user.CacheKeyUserProfile, id.String())); err != nil {
		s.logger.Warnw("Failed to invalidate user profile cache", "user_id", id, "error", err.Error())
	}

	s.logger.Infow("Admin granted vip icon", "user_id", id, "vip_type_id", typeID, "locked", icon.Locked, "expires_at", icon.ExpiresAt)

	item := toVipIconItem(*icon, false)
	return &item, nil
}

func (s *Service) UpdateVip(id, instanceID uuid.UUID, locked bool, expiresAt *time.Time) (*VipIconItem, error) {
	u, err := s.userRepo.FindByID(id)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}
	icon, err := s.vipService.AdminUpdateIcon(id, instanceID, locked, expiresAt)
	if err != nil {
		return nil, err
	}
	s.logger.Infow("Admin updated vip icon", "user_id", id, "instance_id", instanceID, "locked", icon.Locked, "expires_at", icon.ExpiresAt)
	using := u.VipUsedInstanceID != nil && *u.VipUsedInstanceID == icon.ID
	item := toVipIconItem(*icon, using)
	return &item, nil
}

func (s *Service) DeleteVip(id, instanceID uuid.UUID) error {
	if _, err := s.userRepo.FindByID(id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return apperr.ErrUserNotFound
		}
		return err
	}

	if err := s.vipService.AdminDelete(id, instanceID); err != nil {
		return err
	}

	if err := s.cache.Delete(fmt.Sprintf(user.CacheKeyUserProfile, id.String())); err != nil {
		s.logger.Warnw("Failed to invalidate user profile cache", "user_id", id, "error", err.Error())
	}

	s.logger.Infow("Admin deleted vip icon", "user_id", id, "instance_id", instanceID)

	return nil
}

func (s *Service) AddVipDays(id uuid.UUID, action string, days int) (*AddVipDaysResponse, error) {
	if _, err := s.userRepo.FindByID(id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}

	var purchase *models.VipPurchase
	var err error
	if action == "subtract" {
		purchase, err = s.vipService.DeductDays(id, days, "admin", fmt.Sprintf("Admin trừ %d ngày VIP", days))
	} else {
		purchase, err = s.vipService.GrantDays(id, days, "admin", fmt.Sprintf("Admin tặng %d ngày VIP", days))
	}
	if err != nil {
		return nil, err
	}

	if err := s.cache.Delete(fmt.Sprintf(user.CacheKeyUserProfile, id.String())); err != nil {
		s.logger.Warnw("Failed to invalidate user profile cache", "user_id", id, "error", err.Error())
	}

	s.logger.Infow("Admin adjusted vip days", "user_id", id, "action", action, "days", days)

	return &AddVipDaysResponse{
		Days:       purchase.Days,
		VipEndTime: purchase.VipEndTimeAfter.UTC().Format(time.RFC3339),
	}, nil
}

func (s *Service) ListSessions(id uuid.UUID, limit, offset int) (*SessionListResponse, error) {
	if _, err := s.repo.FindByIDUnscoped(id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, apperr.ErrUserNotFound
		}
		return nil, err
	}

	total, err := s.repo.CountSessions(id)
	if err != nil {
		return nil, err
	}

	sessions, err := s.repo.ListSessions(id, limit, offset)
	if err != nil {
		return nil, err
	}

	items := make([]SessionItem, 0, len(sessions))
	for i := range sessions {
		items = append(items, toSessionItem(sessions[i]))
	}

	return &SessionListResponse{
		Items:  items,
		Total:  total,
		Limit:  limit,
		Offset: offset,
	}, nil
}

func (s *Service) Delete(id uuid.UUID) error {
	if _, err := s.userRepo.FindByID(id); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return apperr.ErrUserNotFound
		}
		return err
	}

	if err := s.repo.SoftDelete(id); err != nil {
		return err
	}

	if err := s.cache.Delete(fmt.Sprintf(user.CacheKeyUserProfile, id.String())); err != nil {
		s.logger.Warnw("Failed to invalidate user profile cache", "user_id", id, "error", err.Error())
	}
	if _, err := s.sessions.RevokeAllForBannedUser(id); err != nil {
		s.logger.Errorw("Failed to revoke sessions of deleted user", "user_id", id, "error", err.Error())
	}

	s.logger.Infow("Admin deleted user", "user_id", id)
	return nil
}

func toDetail(u *models.User) *UserDetail {
	d := &UserDetail{
		ID:              u.ID.String(),
		Username:        u.Username,
		FullName:        u.FullName,
		Email:           u.Email,
		Avatar:          u.Avatar,
		Phone:           u.Phone,
		Bio:             u.Bio,
		Gender:          u.Gender,
		DateOfBirth:     formatDate(u.DateOfBirth),
		Ken:             u.Ken,
		IsVip:           isVip(u),
		VipEndTime:      formatTime(u.VipEndTime),
		FollowerCount:   u.FollowerCount,
		FollowingCount:  u.FollowingCount,
		IsActive:        u.IsActive,
		LockedUntil:     formatTime(u.LockedUntil),
		LockReason:      u.LockReason,
		EmailVerified:   u.EmailVerified,
		EmailVerifiedAt: formatTime(u.EmailVerifiedAt),
		LastLoginIP:     u.LastLoginIP,
		LastLoginAt:     formatTime(u.LastLoginAt),
		CreatedAt:       u.CreatedAt.UTC().Format(time.RFC3339),
		UpdatedAt:       u.UpdatedAt.UTC().Format(time.RFC3339),
		DeletedAt:       formatDeletedAt(u.DeletedAt),
	}
	now := time.Now()
	if vipUsed := u.ActiveVipUsed(now); vipUsed != nil {
		d.VipUsed = *vipUsed
		d.VipUsedExpires = formatTime(u.VipUsedExpiresAt)
	}
	if u.AvatarFrameID != nil && !u.AvatarFrameExpired(now) {
		d.AvatarFrameID = *u.AvatarFrameID
		d.FrameExpiresAt = formatTime(u.AvatarFrameExpiresAt)
	}
	return d
}

func toVipIconItem(icon models.UserVipIcon, isUsing bool) VipIconItem {
	return VipIconItem{
		InstanceID: icon.ID.String(),
		TypeID:     icon.VipIconID,
		IsLocked:   icon.IsLocked,
		IsUsing:    isUsing,
		Source:     icon.Source,
		AcquiredAt: icon.AcquiredAt.UTC().Format(time.RFC3339),
		Locked:     icon.Locked,
		ExpiresAt:  utils.FormatOptionalRFC3339(icon.ExpiresAt),
		Expired:    icon.Expired(time.Now()),
	}
}

func toSessionItem(sess models.UserSession) SessionItem {
	return SessionItem{
		ID:           sess.ID.String(),
		DeviceName:   sess.DeviceName,
		Platform:     sess.Platform,
		AppVersion:   sess.AppVersion,
		IPAddress:    sess.IPAddress,
		UserAgent:    sess.UserAgent,
		IsActive:     sess.RevokedAt == nil,
		LastActiveAt: sess.LastActiveAt.UTC().Format(time.RFC3339),
		CreatedAt:    sess.CreatedAt.UTC().Format(time.RFC3339),
		RevokedAt:    formatTime(sess.RevokedAt),
	}
}

func (s *Service) ListUsernameChanges(f UsernameChangeFilter) (*UsernameChangeListResponse, error) {
	rows, total, err := s.repo.ListUsernameChanges(f)
	if err != nil {
		return nil, err
	}
	items := make([]UsernameChangeItem, len(rows))
	for i, row := range rows {
		item := UsernameChangeItem{
			ID: row.ID.String(),
			User: UsernameChangeUser{
				ID:       row.UserID.String(),
				Username: row.CurrentUsername,
				FullName: row.FullName,
				Avatar:   row.Avatar,
			},
			OldUsername:   row.OldUsername,
			NewUsername:   row.NewUsername,
			Cost:          row.Cost,
			ActorType:     row.ActorType,
			ActorUsername: row.AdminUsername,
			ActorFullName: row.AdminFullName,
			CreatedAt:     row.CreatedAt.UTC().Format(time.RFC3339),
		}
		if row.ActorID != nil {
			item.ActorID = row.ActorID.String()
		}
		items[i] = item
	}
	return &UsernameChangeListResponse{Items: items, Total: total, Limit: f.Limit, Offset: f.Offset}, nil
}

func isVip(u *models.User) bool {
	return u.VipEndTime != nil && u.VipEndTime.After(time.Now())
}

func formatTime(t *time.Time) string {
	if t == nil {
		return ""
	}
	return t.UTC().Format(time.RFC3339)
}

func formatDeletedAt(d gorm.DeletedAt) string {
	if !d.Valid {
		return ""
	}
	return d.Time.UTC().Format(time.RFC3339)
}

func formatDate(t *time.Time) string {
	if t == nil {
		return ""
	}
	return t.UTC().Format("2006-01-02")
}
