package push

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"sync"
	"time"

	"firebase.google.com/go/v4/messaging"
	"github.com/google/uuid"
	"go.uber.org/zap"
	"gorm.io/gorm"

	"ola-chat-server/internal/constants"
	"ola-chat-server/internal/models"
	"ola-chat-server/internal/services"
	"ola-chat-server/internal/transport/websocket"
	"ola-chat-server/internal/utils"
)

var isUnregistered = messaging.IsUnregistered

type ConnectionCounter interface {
	GetConnectionCount(userID string) int
}

type fcmSender interface {
	Enabled() bool
	SendEach(ctx context.Context, msgs []*messaging.Message) (*messaging.BatchResponse, error)
}

type cacheStore interface {
	Exists(key string) (bool, error)
	Set(key string, value interface{}, expiration time.Duration) error
	SetNX(key string, value interface{}, expiration time.Duration) (bool, error)
	DeleteIfValue(key string, value interface{}) (bool, error)
	Delete(key string) error
	Get(key string, dest interface{}) error
	GetDel(key string, dest interface{}) error
}

type pendingPush struct {
	Content Content   `json:"content"`
	Gate    notifGate `json:"gate,omitempty"`
}

type tokenStore interface {
	ActiveTokens(userID string) ([]models.DeviceToken, error)
	DeleteToken(token string) error
	NotifSettings(userID string) NotifSettings
	PushEnabled() bool
}

const (
	pushEnabledCacheTTL = time.Minute
	trailingGrace       = time.Second
)

type Sender struct {
	fcm           fcmSender
	cache         cacheStore
	conns         ConnectionCounter
	store         tokenStore
	db            *gorm.DB
	logger        *zap.SugaredLogger
	jobs          chan func()
	trailingDelay time.Duration
	schedule      func(delay time.Duration, fn func())

	enabledMu        sync.Mutex
	enabledVal       bool
	enabledCheckedAt time.Time

	workers   sync.WaitGroup
	closeMu   sync.RWMutex
	closed    bool
	closeOnce sync.Once
}

func NewSender(fcm *FCMClient, cache *services.CacheService, presence *websocket.PresenceService, db *gorm.DB, logger *zap.SugaredLogger) *Sender {
	log := logger.Named("[push_sender]")
	s := &Sender{
		fcm:           fcm,
		cache:         cache,
		conns:         presence,
		store:         newGormStore(db, log),
		db:            db,
		logger:        log,
		jobs:          make(chan func(), PushDispatchQueueSize),
		trailingDelay: time.Duration(PushThrottleTTLSeconds)*time.Second + trailingGrace,
		schedule:      func(delay time.Duration, fn func()) { time.AfterFunc(delay, fn) },
	}
	for i := 0; i < PushDispatchWorkers; i++ {
		s.workers.Add(1)
		utils.SafeGo(log, s.worker)
	}
	return s
}

func (s *Sender) worker() {
	defer s.workers.Done()
	for job := range s.jobs {
		s.runJob(job)
	}
}

func (s *Sender) Close(timeout time.Duration) {
	s.closeOnce.Do(func() {
		s.closeMu.Lock()
		s.closed = true
		close(s.jobs)
		s.closeMu.Unlock()
	})
	done := make(chan struct{})
	go func() {
		s.workers.Wait()
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(timeout):
		s.logger.Warnw("Push sender drain timed out, some queued pushes were dropped")
	}
}

func (s *Sender) runJob(job func()) {
	defer func() {
		if r := recover(); r != nil {
			s.logger.Errorw("Push job panicked", "panic", r)
		}
	}()
	job()
}

func (s *Sender) pushEnabled() bool {
	s.enabledMu.Lock()
	defer s.enabledMu.Unlock()
	if time.Since(s.enabledCheckedAt) > pushEnabledCacheTTL {
		s.enabledVal = s.store.PushEnabled()
		s.enabledCheckedAt = time.Now()
	}
	return s.enabledVal
}

func (s *Sender) enqueue(job func()) {
	if !s.pushEnabled() || s.fcm == nil || !s.fcm.Enabled() {
		return
	}
	s.closeMu.RLock()
	defer s.closeMu.RUnlock()
	if s.closed {
		return
	}
	select {
	case s.jobs <- job:
	default:
		s.logger.Warnw("Push dispatch queue full, dropping job")
	}
}

func (s *Sender) SendDM(recipients []string, in DMPush) {
	if in.ConversationType != constants.ConversationTypeDirect || in.ConversationID == "" {
		return
	}
	source := constants.PushDMSource(in.ConversationID)
	seq := time.Now().UnixNano()
	for _, uid := range recipients {
		if uid == in.SenderID || uid == "" {
			continue
		}
		recipientID := uid
		perUser := in
		perUser.UnreadCount = in.UnreadByUser[uid]
		content := buildDMContent(perUser)
		content.Seq = seq
		s.enqueue(func() {
			s.process(recipientID, source, in.MessageID, gateMessage, content)
		})
	}
}

func (s *Sender) SendMeNotification(recipientID string, notification map[string]interface{}, unread int) {
	if recipientID == "" || notification == nil {
		return
	}
	id, ntype, actorName, preview := parseNotifFields(notification)
	content := buildMeNotifContent(id, actorName, ntype, preview, notifActorCount(notification), unread)
	content.Seq = time.Now().UnixNano()
	s.enqueue(func() {
		s.process(recipientID, constants.PushSourceMeNotif, id, meNotifGate(ntype), content)
	})
}

func (s *Sender) SendAppNotification(recipientID string, notification map[string]interface{}, unread int, devices []models.DeviceToken) {
	if recipientID == "" || notification == nil {
		return
	}
	id, ntype, actorName, preview := parseNotifFields(notification)
	content := buildAppNotifContent(id, actorName, ntype, preview, unread)
	content.Seq = time.Now().UnixNano()
	s.enqueue(func() {
		if len(devices) > 0 {
			s.deliver(recipientID, constants.PushSourceAppNotif, id, gateNone, content, devices, false)
			return
		}
		s.process(recipientID, constants.PushSourceAppNotif, id, gateNone, content)
	})
}

func notifActorCount(notification map[string]interface{}) int {
	count, _ := notification["actorCount"].(float64)
	return int(count)
}

func parseNotifFields(notification map[string]interface{}) (id, ntype, actorName, preview string) {
	id, _ = notification["id"].(string)
	ntype, _ = notification["type"].(string)
	preview, _ = notification["preview"].(string)
	if actor, ok := notification["actor"].(map[string]interface{}); ok {
		fullName, _ := actor["fullName"].(string)
		username, _ := actor["username"].(string)
		actorName = firstNonEmpty(fullName, username)
	}
	return id, ntype, actorName, preview
}

func (s *Sender) process(recipientID, source, eventID string, gate notifGate, content Content) {
	if s.conns.GetConnectionCount(recipientID) > 0 && !s.isBackground(recipientID) {
		return
	}
	if !s.notifAllowed(recipientID, gate) {
		return
	}

	tokens, err := s.store.ActiveTokens(recipientID)
	if err != nil {
		s.logger.Warnw("Failed to load push tokens", "recipient_id", recipientID, "error", err.Error())
		return
	}
	if len(tokens) == 0 {
		return
	}
	s.deliver(recipientID, source, eventID, gate, content, tokens, true)
}

func (s *Sender) deliver(recipientID, source, eventID string, gate notifGate, content Content, tokens []models.DeviceToken, throttle bool) {
	owner := uuid.NewString()
	var eventKey string
	if eventID != "" {
		eventKey = fmt.Sprintf(CacheKeyPushEvent, recipientID, eventID)
		if ok, err := s.cache.SetNX(eventKey, owner, time.Duration(PushEventTTLSeconds)*time.Second); err == nil && !ok {
			return
		} else if err != nil {
			eventKey = ""
		}
	}

	var throttleKey string
	if throttle {
		throttleKey = fmt.Sprintf(CacheKeyPushThrottle, recipientID, source)
		acquired, err := s.cache.SetNX(throttleKey, owner, time.Duration(PushThrottleTTLSeconds)*time.Second)
		if err == nil && !acquired {
			s.storePending(recipientID, source, pendingPush{Content: content, Gate: gate})
			return
		}
		if err != nil {
			throttleKey = ""
		} else {
			s.clearPending(recipientID, source)
		}
	}

	if !s.store.PushEnabled() {
		s.rollbackKey(eventKey, owner)
		s.rollbackKey(throttleKey, owner)
		return
	}

	data := map[string]string{
		"notifId": content.NotifID,
		"channel": content.Channel,
		"title":   content.Title,
		"body":    content.Body,
		"ownerId": recipientID,
	}
	for k, v := range content.Data {
		data[k] = v
	}

	ttl := PushTTLHours * time.Hour
	msgs := make([]*messaging.Message, 0, len(tokens))
	for _, t := range tokens {
		msgs = append(msgs, buildMessage(t, content, data, ttl))
	}

	successCount, failureCount, sendErr := s.sendInChunks(recipientID, source, tokens, msgs)
	if sendErr != nil || successCount == 0 {
		s.rollbackKey(eventKey, owner)
		s.rollbackKey(throttleKey, owner)
	}
	if sendErr != nil {
		s.logger.Warnw("Push send failed", "recipient_id", recipientID, "source", source, "error", sendErr.Error())
		return
	}
	if successCount > 0 {
		s.logger.Infow("Push sent", "recipient_id", recipientID, "source", source, "success", successCount, "failure", failureCount)
		if throttleKey != "" {
			s.scheduleTrailing(recipientID, source)
		}
	}
}

func buildMessage(token models.DeviceToken, content Content, data map[string]string, ttl time.Duration) *messaging.Message {
	msg := &messaging.Message{Token: token.Token, Data: data}
	if token.Platform == constants.PushPlatformIOS {
		msg.APNS = apnsConfig(content, ttl)
		return msg
	}
	msg.Android = &messaging.AndroidConfig{
		Priority:    "high",
		CollapseKey: content.Collapse,
		TTL:         &ttl,
	}
	return msg
}

func hasRichMedia(data map[string]string) bool {
	return data["imageUrl"] != "" || data["senderAvatar"] != ""
}

func apnsConfig(content Content, ttl time.Duration) *messaging.APNSConfig {
	headers := map[string]string{
		APNSHeaderPushType:   APNSPushTypeAlert,
		APNSHeaderPriority:   APNSPriorityHigh,
		APNSHeaderExpiration: strconv.FormatInt(time.Now().Add(ttl).Unix(), 10),
	}
	if content.NotifID != "" {
		headers[APNSHeaderCollapseID] = content.NotifID
	}
	return &messaging.APNSConfig{
		Headers: headers,
		Payload: &messaging.APNSPayload{
			Aps: &messaging.Aps{
				Alert:          &messaging.ApsAlert{Title: content.Title, Body: content.Body},
				Sound:          APNSSoundDefault,
				ThreadID:       content.NotifID,
				MutableContent: hasRichMedia(content.Data),
			},
		},
	}
}

func (s *Sender) storePending(recipientID, source string, p pendingPush) {
	key := constants.PushPendingKey(recipientID, source)
	var existing pendingPush
	if err := s.cache.Get(key, &existing); err == nil && existing.Content.Seq > p.Content.Seq {
		return
	}
	if err := s.cache.Set(key, p, time.Duration(PushPendingTTLSeconds)*time.Second); err != nil {
		s.logger.Warnw("Failed to store pending push", "recipient_id", recipientID, "source", source, "error", err.Error())
	}
}

func (s *Sender) clearPending(recipientID, source string) {
	if err := s.cache.Delete(constants.PushPendingKey(recipientID, source)); err != nil {
		s.logger.Warnw("Failed to clear pending push", "recipient_id", recipientID, "source", source, "error", err.Error())
	}
}

func (s *Sender) scheduleTrailing(recipientID, source string) {
	s.schedule(s.trailingDelay, func() {
		s.enqueue(func() { s.flushPending(recipientID, source) })
	})
}

func (s *Sender) flushPending(recipientID, source string) {
	var p pendingPush
	if err := s.cache.GetDel(constants.PushPendingKey(recipientID, source), &p); err != nil {
		return
	}
	gate := p.Gate
	if gate == gateNone && strings.HasPrefix(source, constants.PushSourceDMPrefix) {
		gate = gateMessage
	}
	s.process(recipientID, source, "", gate, p.Content)
}

func (s *Sender) sendInChunks(recipientID, source string, tokens []models.DeviceToken, msgs []*messaging.Message) (successCount, failureCount int, firstErr error) {
	for start := 0; start < len(msgs); start += PushSendBatchSize {
		end := start + PushSendBatchSize
		if end > len(msgs) {
			end = len(msgs)
		}

		ctx, cancel := context.WithTimeout(context.Background(), time.Duration(PushSendTimeoutSeconds)*time.Second)
		resp, err := s.fcm.SendEach(ctx, msgs[start:end])
		cancel()
		if err != nil {
			if firstErr == nil {
				firstErr = err
			}
			failureCount += end - start
			continue
		}

		successCount += resp.SuccessCount
		failureCount += resp.FailureCount
		for i, r := range resp.Responses {
			if r.Error == nil {
				continue
			}
			if isUnregistered(r.Error) {
				if delErr := s.store.DeleteToken(tokens[start+i].Token); delErr != nil {
					s.logger.Warnw("Failed to delete unregistered token", "recipient_id", recipientID, "error", delErr.Error())
				}
				continue
			}
			s.logger.Warnw("Push delivery failed for token", "recipient_id", recipientID, "source", source, "error", r.Error.Error())
		}
	}
	if successCount > 0 {
		firstErr = nil
	}
	return successCount, failureCount, firstErr
}

func (s *Sender) rollbackKey(key, owner string) {
	if key == "" {
		return
	}
	if _, err := s.cache.DeleteIfValue(key, owner); err != nil {
		s.logger.Warnw("Failed to rollback push key", "key", key, "error", err.Error())
	}
}

func (s *Sender) isBackground(userID string) bool {
	key := fmt.Sprintf(websocket.CacheKeyPresenceBackground, userID)
	exists, err := s.cache.Exists(key)
	if err != nil {
		s.logger.Warnw("Failed to check background state", "user_id", userID, "error", err.Error())
		return false
	}
	return exists
}

func (s *Sender) notifAllowed(userID string, gate notifGate) bool {
	if gate == gateNone {
		return true
	}
	var cached cachedNotifSettings
	key := fmt.Sprintf(constants.CacheKeyUserSettings, userID)
	if err := s.cache.Get(key, &cached); err == nil {
		if enabled, ok := cached.allows(gate); ok {
			return enabled
		}
	}
	return s.store.NotifSettings(userID).Allows(gate)
}
