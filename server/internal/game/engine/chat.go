package engine

import (
	"strings"
	"time"
	"unicode/utf8"

	"ola-chat-server/internal/game/protocol"

	"github.com/google/uuid"
)

const maxChatMessageIDLength = 64

func (e *Engine) Chat(gameID, userID, matchID, text string) {
	m := e.matchForUser(gameID, userID)
	if m == nil {
		e.sendError(gameID, userID, protocol.ErrorCodeNoMatch, "no active match")
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.over {
		e.sendError(gameID, userID, protocol.ErrorCodeNoMatch, "no active match")
		return
	}
	if matchID == "" || matchID != m.ID {
		e.sendError(gameID, userID, protocol.ErrorCodeMatchMismatch, "chat does not belong to the active match")
		return
	}
	text, code, message := validateChatText(text)
	if code != "" {
		e.sendError(gameID, userID, code, message)
		return
	}

	m.ensureSeats()
	senderIdx := m.playerIndex(userID)
	now := time.Now()
	if last := m.lastChatAt[senderIdx]; !last.IsZero() && now.Sub(last) < chatCooldown {
		e.sendError(gameID, userID, protocol.ErrorCodeChatRateLimited, "chat messages are being sent too quickly")
		return
	}
	m.lastChatAt[senderIdx] = now
	data := protocol.ChatMessageData{
		ID:      uuid.NewString(),
		MatchID: m.ID,
		UserID:  userID,
		Name:    m.players[senderIdx].Name,
		Text:    text,
		SentAt:  now.UnixMilli(),
	}
	for _, player := range m.players {
		e.toUser(m.GameID, player.ID, protocol.OutEnvelope{
			Type: protocol.S2CChatMessage,
			Data: data,
		})
	}
	e.toMatch(m.GameID, m.ID, protocol.OutEnvelope{Type: protocol.S2CChatMessage, Data: data})
}

func (e *Engine) RoomChat(gameID, userID, roomID, text string) {
	e.roomChat(gameID, protocol.PlayerInfo{ID: userID}, roomID, text, false)
}

func (e *Engine) WatcherRoomChat(gameID string, viewer protocol.PlayerInfo, roomID, text string) {
	e.roomChat(gameID, viewer, roomID, text, true)
}

func (e *Engine) roomChat(gameID string, sender protocol.PlayerInfo, roomID, text string, watching bool) {
	e.roomMu.Lock()
	defer e.roomMu.Unlock()

	userID := sender.ID
	if roomID == "" {
		e.sendError(gameID, userID, protocol.ErrorCodeRoomNotFound, "room id is required")
		return
	}
	room, exists := e.store.Get(gameID, roomID)
	if !exists {
		e.sendError(gameID, userID, protocol.ErrorCodeRoomNotFound, "room not found")
		return
	}
	watcher := watching && !room.hasMember(userID)
	switch {
	case watcher && !spectatorsAllowed(&room), !watcher && !room.hasMember(userID):
		e.sendError(gameID, userID, protocol.ErrorCodeNotRoomMember, "only room members can chat")
		return
	case watcher && !viewerChatAllowed(&room):
		e.sendError(gameID, userID, protocol.ErrorCodeViewerChatOff, "this room does not let viewers chat")
		return
	case !watcher && len(room.guestList()) == 0:
		e.sendError(gameID, userID, protocol.ErrorCodeRoomNotFull, "another player is required to chat")
		return
	}
	text, code, message := validateChatText(text)
	if code != "" {
		e.sendError(gameID, userID, code, message)
		return
	}

	now := time.Now()
	if !allowChat(e.roomChatLast, userKey(gameID, userID), now) {
		e.sendError(gameID, userID, protocol.ErrorCodeChatRateLimited, "chat messages are being sent too quickly")
		return
	}

	senderName := sender.Name
	if room.OwnerID == userID {
		senderName = room.OwnerName
	} else if idx := room.guestIndex(userID); idx >= 0 {
		senderName = room.guestList()[idx].Name
	}
	data := protocol.ChatMessageData{
		ID:        uuid.NewString(),
		RoomID:    room.ID,
		UserID:    userID,
		Name:      senderName,
		Text:      text,
		SentAt:    now.UnixMilli(),
		Spectator: watcher,
	}
	for _, recipientID := range room.memberIDs() {
		e.toUser(room.GameID, recipientID, protocol.OutEnvelope{
			Type: protocol.S2CChatMessage,
			Data: data,
		})
	}
	if spectatorsAllowed(&room) {
		e.toRoomWatchers(room.GameID, room.ID, protocol.OutEnvelope{Type: protocol.S2CChatMessage, Data: data})
	}
}

func (e *Engine) SpectatorChat(gameID string, viewer protocol.PlayerInfo, matchID, text string) {
	table, playing := e.playingMatchTable(gameID, matchID)
	if !playing {
		e.sendError(gameID, viewer.ID, protocol.ErrorCodeNoMatch, "no active match")
		return
	}
	players := table.players
	if isPlayer(players, viewer.ID) {
		e.Chat(gameID, viewer.ID, matchID, text)
		return
	}
	if !table.viewerChat {
		e.sendError(gameID, viewer.ID, protocol.ErrorCodeViewerChatOff, "this room does not let viewers chat")
		return
	}
	if e.SpectatorKicked(gameID, matchID, viewer.ID) {
		e.sendError(gameID, viewer.ID, protocol.ErrorCodeSpectateKicked, "the room owner removed you from this match")
		return
	}
	text, code, message := validateChatText(text)
	if code != "" {
		e.sendError(gameID, viewer.ID, code, message)
		return
	}

	now := time.Now()
	e.viewerChatMu.Lock()
	allowed := allowChat(e.viewerChatLast, userKey(gameID, viewer.ID), now)
	e.viewerChatMu.Unlock()
	if !allowed {
		e.sendError(gameID, viewer.ID, protocol.ErrorCodeChatRateLimited, "chat messages are being sent too quickly")
		return
	}

	envelope := protocol.OutEnvelope{
		Type: protocol.S2CChatMessage,
		Data: protocol.ChatMessageData{
			ID:        uuid.NewString(),
			MatchID:   matchID,
			UserID:    viewer.ID,
			Name:      viewer.Name,
			Text:      text,
			SentAt:    now.UnixMilli(),
			Spectator: true,
		},
	}
	for _, player := range players {
		e.toUser(gameID, player.ID, envelope)
	}
	e.toMatch(gameID, matchID, envelope)
}

func (e *Engine) DeleteChat(gameID, userID, matchID, messageID string) {
	if messageID == "" || len(messageID) > maxChatMessageIDLength {
		e.sendError(gameID, userID, protocol.ErrorCodeInvalidChatMessage, "chat message id is invalid")
		return
	}
	table, playing := e.playingMatchTable(gameID, matchID)
	if !playing {
		e.sendError(gameID, userID, protocol.ErrorCodeNoMatch, "no active match")
		return
	}
	if table.ownerID == "" || table.ownerID != userID {
		e.sendError(gameID, userID, protocol.ErrorCodeNotRoomOwner, "only the room owner can delete messages")
		return
	}
	envelope := protocol.OutEnvelope{
		Type: protocol.S2CChatDeleted,
		Data: protocol.ChatDeletedData{MatchID: matchID, MessageID: messageID},
	}
	for _, player := range table.players {
		e.toUser(gameID, player.ID, envelope)
	}
	e.toMatch(gameID, matchID, envelope)
}

func allowChat(last map[string]time.Time, key string, now time.Time) bool {
	if sent := last[key]; !sent.IsZero() && now.Sub(sent) < chatCooldown {
		return false
	}
	if len(last) >= chatRatePruneSize {
		for k, sent := range last {
			if now.Sub(sent) >= chatCooldown {
				delete(last, k)
			}
		}
	}
	last[key] = now
	return true
}

func (e *Engine) MatchReaction(gameID, userID, matchID, reactionType string) {
	m := e.matchForUser(gameID, userID)
	if m == nil {
		e.sendError(gameID, userID, protocol.ErrorCodeNoMatch, "no active match")
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.over {
		e.sendError(gameID, userID, protocol.ErrorCodeNoMatch, "no active match")
		return
	}
	if matchID == "" || matchID != m.ID {
		e.sendError(gameID, userID, protocol.ErrorCodeMatchMismatch, "reaction does not belong to the active match")
		return
	}
	if !validReactionType(reactionType) {
		e.sendError(gameID, userID, protocol.ErrorCodeInvalidReaction, "invalid reaction")
		return
	}

	m.ensureSeats()
	senderIdx := m.playerIndex(userID)
	now := time.Now()
	if last := m.lastReactionAt[senderIdx]; !last.IsZero() && now.Sub(last) < reactionCooldown {
		e.sendError(gameID, userID, protocol.ErrorCodeReactionRateLimited, "reactions are being sent too quickly")
		return
	}
	m.lastReactionAt[senderIdx] = now
	data := protocol.ReactionData{
		MatchID: m.ID,
		UserID:  userID,
		Type:    reactionType,
		SentAt:  now.UnixMilli(),
	}
	for _, player := range m.players {
		e.toUser(m.GameID, player.ID, protocol.OutEnvelope{Type: protocol.S2CReaction, Data: data})
	}
	e.toMatch(m.GameID, m.ID, protocol.OutEnvelope{Type: protocol.S2CReaction, Data: data})
}

func validReactionType(reactionType string) bool {
	switch reactionType {
	case protocol.ReactionTypeLike,
		protocol.ReactionTypeLove,
		protocol.ReactionTypeHaha,
		protocol.ReactionTypeWow,
		protocol.ReactionTypeSad,
		protocol.ReactionTypeAngry:
		return true
	default:
		return false
	}
}

func validateChatText(text string) (string, string, string) {
	text = strings.TrimSpace(text)
	if text == "" {
		return "", protocol.ErrorCodeInvalidChat, "chat message cannot be empty"
	}
	if utf8.RuneCountInString(text) > maxChatRunes {
		return "", protocol.ErrorCodeChatTooLong, "chat message is too long"
	}
	return text, "", ""
}

// clearRoomChatRate must be called while roomMu is held.
func (e *Engine) clearRoomChatRate(gameID string, userIDs ...string) {
	for _, userID := range userIDs {
		if userID != "" {
			delete(e.roomChatLast, userKey(gameID, userID))
		}
	}
}
