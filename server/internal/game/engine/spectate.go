package engine

import (
	"ola-chat-server/internal/game/logic"
	"ola-chat-server/internal/game/protocol"
)

type Deliver func(envelope protocol.OutEnvelope)

const roomUnavailableReason = "unavailable"

func spectateError(deliver Deliver, code, message string) bool {
	deliver(protocol.OutEnvelope{Type: protocol.S2CError, Data: protocol.ErrorData{Code: code, Message: message}})
	return false
}

func (e *Engine) SpectateList(gameID, userID string) {
	snapshots, err := e.activeStore.List(gameID)
	if err != nil {
		e.logger.Errorw("Failed to list matches for spectating", "game_id", gameID, "error", err)
		e.sendError(gameID, userID, protocol.ErrorCodeSpectateFailed, "failed to load matches")
		return
	}
	entries := make([]protocol.SpectateListEntry, 0, len(snapshots))
	for _, snapshot := range snapshots {
		if snapshot.Status != matchStatusPlaying || snapshot.GameID != gameID || !spectatorsAllowed(tableRoom(snapshot.Room, snapshot.ClosedRoom)) {
			continue
		}
		count, countErr := e.activeStore.SpectatorCount(gameID, snapshot.ID)
		if countErr != nil {
			e.logger.Warnw("Failed to count spectators", "match_id", snapshot.ID, "error", countErr)
		}
		entry := protocol.SpectateListEntry{
			MatchID:    snapshot.ID,
			Players:    snapshot.Players,
			Bet:        snapshot.Bet,
			StartedAt:  snapshot.StartedAt,
			Spectators: count,
		}
		if snapshot.Room != nil {
			entry.RoomID = snapshot.Room.ID
		}
		entries = append(entries, entry)
	}
	e.toUser(gameID, userID, protocol.OutEnvelope{
		Type: protocol.S2CSpectateList,
		Data: protocol.SpectateListData{Matches: entries},
	})
}

// SpectateJoin must be called after the caller's socket has joined the match
// room; the snapshot is delivered while the match lock is held so no STATE can
// slip in between the snapshot and the live stream. spectatorID identifies one
// socket (not a user) so every tab holds its own seat.
func (e *Engine) SpectateJoin(gameID string, viewer protocol.PlayerInfo, matchID, spectatorID string, deliver Deliver) bool {
	userID := viewer.ID
	gameLogic, err := logic.Get(gameID)
	if err != nil {
		return spectateError(deliver, protocol.ErrorCodeUnknownGame, err.Error())
	}
	if !spectatable(gameLogic) {
		return spectateError(deliver, protocol.ErrorCodeSpectateNotSupported, "this game cannot be spectated")
	}
	if matchID == "" || spectatorID == "" {
		return spectateError(deliver, protocol.ErrorCodeMatchNotFound, "match not found")
	}
	if e.hasActiveMatch(gameID, userID) {
		return spectateError(deliver, protocol.ErrorCodeSpectateOwnMatch, "you are playing a match")
	}

	_, status, err := e.activeStore.AddSpectator(gameID, matchID, spectatorID, viewer, MaxSpectators)
	if err != nil {
		e.logger.Errorw("Failed to add spectator", "match_id", matchID, "user_id", userID, "error", err)
		return spectateError(deliver, protocol.ErrorCodeSpectateFailed, "failed to join as spectator")
	}
	switch status {
	case SpectatorBanned:
		return spectateError(deliver, protocol.ErrorCodeSpectateKicked, "the room owner removed you from this match")
	case SpectatorMatchNotFound:
		return spectateError(deliver, protocol.ErrorCodeMatchNotFound, "match not found")
	case SpectatorFull:
		return spectateError(deliver, protocol.ErrorCodeSpectateFull, "spectator slots are full")
	}

	release := func() {
		if removeErr := e.activeStore.RemoveSpectator(gameID, matchID, spectatorID); removeErr != nil {
			e.logger.Warnw("Failed to roll back spectator", "match_id", matchID, "error", removeErr)
		}
	}
	joined, ok := e.deliverSpectateSnapshot(gameLogic, gameID, userID, matchID, len(e.spectatorList(gameID, matchID)), deliver)
	if !ok {
		release()
		return false
	}
	if !joined {
		release()
		return spectateError(deliver, protocol.ErrorCodeSpectateOwnMatch, "you are playing this match")
	}
	e.broadcastSpectators(gameID, matchID)
	return true
}

func (e *Engine) SpectateLeave(gameID, matchID, spectatorID string, deliver Deliver) {
	if matchID == "" || spectatorID == "" {
		return
	}
	if err := e.activeStore.RemoveSpectator(gameID, matchID, spectatorID); err != nil {
		e.logger.Warnw("Failed to remove spectator", "match_id", matchID, "error", err)
	}
	e.broadcastSpectators(gameID, matchID)
	if deliver != nil {
		deliver(protocol.OutEnvelope{
			Type: protocol.S2CSpectateLeft,
			Data: protocol.SpectateLeftData{MatchID: matchID, Reason: protocol.SpectateLeftReasonLeft},
		})
	}
}

func (e *Engine) spectatorList(gameID, matchID string) []protocol.PlayerInfo {
	viewers, err := e.activeStore.Spectators(gameID, matchID)
	if err != nil {
		e.logger.Warnw("Failed to list spectators", "match_id", matchID, "error", err)
	}
	if viewers == nil {
		viewers = []protocol.PlayerInfo{}
	}
	return viewers
}

func (e *Engine) spectatorsEnvelope(gameID, matchID string) protocol.OutEnvelope {
	return protocol.OutEnvelope{
		Type: protocol.S2CSpectators,
		Data: protocol.SpectatorsData{MatchID: matchID, Spectators: e.spectatorList(gameID, matchID)},
	}
}

func (e *Engine) playingMatchPlayers(gameID, matchID string) ([]protocol.PlayerInfo, bool) {
	table, playing := e.playingMatchTable(gameID, matchID)
	return table.players, playing
}

type playingTable struct {
	players    []protocol.PlayerInfo
	ownerID    string
	viewerChat bool
	settings   *Room
}

func tableRoom(room, closedRoom *Room) *Room {
	if room != nil {
		return room
	}
	return closedRoom
}

func tableOf(players []protocol.PlayerInfo, room, closedRoom *Room) playingTable {
	settings := tableRoom(room, closedRoom)
	table := playingTable{players: players, viewerChat: viewerChatAllowed(settings), settings: cloneRoom(settings)}
	if room != nil {
		table.ownerID = room.OwnerID
	}
	return table
}

func (e *Engine) playingMatchTable(gameID, matchID string) (playingTable, bool) {
	if m := e.matchByID(matchID); m != nil && m.GameID == gameID {
		m.mu.Lock()
		defer m.mu.Unlock()
		if m.over {
			return playingTable{}, false
		}
		return tableOf(append([]protocol.PlayerInfo(nil), m.players...), m.room, m.closedRoom), true
	}
	snapshot, found, err := e.activeStore.Get(gameID, matchID)
	if err != nil || !found || snapshot.Status != matchStatusPlaying || snapshot.GameID != gameID {
		return playingTable{}, false
	}
	return tableOf(snapshot.Players, snapshot.Room, snapshot.ClosedRoom), true
}

func (e *Engine) SpectatorKicked(gameID, matchID, userID string) bool {
	kicked, err := e.activeStore.SpectatorKicked(gameID, matchID, userID)
	if err != nil {
		e.logger.Warnw("Failed to check kicked spectator", "match_id", matchID, "user_id", userID, "error", err)
		return true
	}
	return kicked
}

func (e *Engine) SpectateKick(gameID, ownerID, matchID, targetID string) bool {
	table, playing := e.playingMatchTable(gameID, matchID)
	if !playing {
		e.sendError(gameID, ownerID, protocol.ErrorCodeMatchNotFound, "match not found")
		return false
	}
	if table.ownerID == "" || table.ownerID != ownerID {
		e.sendError(gameID, ownerID, protocol.ErrorCodeNotRoomOwner, "only the room owner can remove spectators")
		return false
	}
	if targetID == "" || isPlayer(table.players, targetID) || !isPlayer(e.spectatorList(gameID, matchID), targetID) {
		e.sendError(gameID, ownerID, protocol.ErrorCodeSpectatorNotFound, "spectator not found")
		return false
	}
	if err := e.activeStore.KickSpectator(gameID, matchID, targetID); err != nil {
		e.logger.Errorw("Failed to kick spectator", "match_id", matchID, "user_id", targetID, "error", err)
		e.sendError(gameID, ownerID, protocol.ErrorCodeSpectateFailed, "failed to remove spectator")
		return false
	}
	e.revokeVoice(table.settings, targetID)
	e.toUser(gameID, targetID, protocol.OutEnvelope{
		Type: protocol.S2CSpectateLeft,
		Data: protocol.SpectateLeftData{MatchID: matchID, Reason: protocol.SpectateLeftReasonKicked},
	})
	e.broadcastSpectators(gameID, matchID)
	e.logger.Infow("Spectator kicked", "match_id", matchID, "owner", ownerID, "user_id", targetID)
	return true
}

func (e *Engine) broadcastSpectators(gameID, matchID string) {
	players, playing := e.playingMatchPlayers(gameID, matchID)
	if !playing {
		return
	}
	envelope := e.spectatorsEnvelope(gameID, matchID)
	for _, p := range players {
		e.toUser(gameID, p.ID, envelope)
	}
	e.toMatch(gameID, matchID, envelope)
}

func spectatorsAllowed(room *Room) bool {
	if room == nil {
		return true
	}
	if room.AllowSpectators != nil {
		return *room.AllowSpectators
	}
	return room.Password == ""
}

func viewerChatAllowed(room *Room) bool {
	return room == nil || room.ViewerChat == nil || *room.ViewerChat
}

func cloneBool(value *bool) *bool {
	if value == nil {
		return nil
	}
	copied := *value
	return &copied
}

func isPlayer(players []protocol.PlayerInfo, userID string) bool {
	for _, p := range players {
		if p.ID == userID {
			return true
		}
	}
	return false
}

// Returns (joined, found). joined=false with found=true means the user is a player.
func (e *Engine) deliverSpectateSnapshot(gameLogic logic.GameLogic, gameID, userID, matchID string, count int, deliver Deliver) (bool, bool) {
	if m := e.matchByID(matchID); m != nil && m.GameID == gameID {
		m.mu.Lock()
		defer m.mu.Unlock()
		if m.over {
			deliver(protocol.OutEnvelope{Type: protocol.S2CError, Data: protocol.ErrorData{Code: protocol.ErrorCodeMatchNotFound, Message: "match not found"}})
			return false, false
		}
		if isPlayer(m.players, userID) {
			return false, true
		}
		settings := tableRoom(m.room, m.closedRoom)
		if !spectatorsAllowed(settings) {
			spectateError(deliver, protocol.ErrorCodeSpectateNotAllowed, "this room does not allow spectators")
			return false, false
		}
		roomOwnerID := ""
		if m.room != nil {
			roomOwnerID = m.room.OwnerID
		}
		deliver(protocol.OutEnvelope{Type: protocol.S2CSpectateJoined, Data: protocol.SpectateJoinedData{
			MatchID:     m.ID,
			GameID:      m.GameID,
			Players:     append([]protocol.PlayerInfo(nil), m.players...),
			State:       spectatorView(m.logic, m.state),
			Turn:        m.turnIdx,
			Deadline:    m.deadline.UnixMilli(),
			Bet:         m.bet,
			RoomOwnerID: roomOwnerID,
			Spectators:  count,
			ViewerChat:  viewerChatAllowed(settings),
		}})
		return true, true
	}

	snapshot, found, err := e.activeStore.Get(gameID, matchID)
	if err != nil {
		e.logger.Errorw("Failed to load match snapshot for spectating", "match_id", matchID, "error", err)
		deliver(protocol.OutEnvelope{Type: protocol.S2CError, Data: protocol.ErrorData{Code: protocol.ErrorCodeSpectateFailed, Message: "failed to join as spectator"}})
		return false, false
	}
	if !found || snapshot.Status != matchStatusPlaying || snapshot.GameID != gameID {
		deliver(protocol.OutEnvelope{Type: protocol.S2CError, Data: protocol.ErrorData{Code: protocol.ErrorCodeMatchNotFound, Message: "match not found"}})
		return false, false
	}
	if isPlayer(snapshot.Players, userID) {
		return false, true
	}
	settings := tableRoom(snapshot.Room, snapshot.ClosedRoom)
	if !spectatorsAllowed(settings) {
		spectateError(deliver, protocol.ErrorCodeSpectateNotAllowed, "this room does not allow spectators")
		return false, false
	}
	state, err := gameLogic.DecodeState(snapshot.State)
	if err != nil {
		e.logger.Errorw("Failed to decode match snapshot for spectating", "match_id", matchID, "error", err)
		deliver(protocol.OutEnvelope{Type: protocol.S2CError, Data: protocol.ErrorData{Code: protocol.ErrorCodeSpectateFailed, Message: "failed to join as spectator"}})
		return false, false
	}
	roomOwnerID := ""
	if snapshot.Room != nil {
		roomOwnerID = snapshot.Room.OwnerID
	}
	deliver(protocol.OutEnvelope{Type: protocol.S2CSpectateJoined, Data: protocol.SpectateJoinedData{
		MatchID:     snapshot.ID,
		GameID:      snapshot.GameID,
		Players:     snapshot.Players,
		State:       spectatorView(gameLogic, state),
		Turn:        snapshot.TurnIndex,
		Deadline:    snapshot.TurnDeadline,
		Bet:         snapshot.Bet,
		RoomOwnerID: roomOwnerID,
		Spectators:  count,
		ViewerChat:  viewerChatAllowed(settings),
	}})
	return true, true
}

func (e *Engine) notifySpectatorsMatchOver(m *Match, data protocol.MatchOverData) {
	if !spectatable(m.logic) {
		return
	}
	data.Payout = 0
	data.KenDelta = 0
	data.State = spectatorView(m.logic, m.state)
	e.toMatch(m.GameID, m.ID, protocol.OutEnvelope{Type: protocol.S2CMatchOver, Data: data})
	e.toMatch(m.GameID, m.ID, protocol.OutEnvelope{
		Type: protocol.S2CSpectateLeft,
		Data: protocol.SpectateLeftData{MatchID: m.ID, Reason: protocol.SpectateLeftReasonMatchOver},
	})
	if err := e.activeStore.ClearSpectators(m.GameID, m.ID); err != nil {
		e.logger.Warnw("Failed to clear spectators", "match_id", m.ID, "error", err)
	}
}

func (e *Engine) WatchRoom(gameID, userID, roomID string, deliver Deliver) bool {
	unavailable := func() bool {
		deliver(protocol.OutEnvelope{
			Type: protocol.S2CRoomClosed,
			Data: protocol.RoomClosedData{RoomID: roomID, Reason: roomUnavailableReason},
		})
		return false
	}
	if roomID == "" {
		return unavailable()
	}
	if room, exists := e.store.Get(gameID, roomID); exists {
		if !spectatorsAllowed(&room) || room.hasMember(userID) {
			return unavailable()
		}
		state := roomStateData(room, "", "")
		state.Watcher = true
		deliver(protocol.OutEnvelope{Type: protocol.S2CRoomState, Data: state})
		return true
	}
	m := e.matchByID(e.matchIDForRoom(roomID))
	if m == nil || m.GameID != gameID {
		return unavailable()
	}
	m.mu.Lock()
	watchable := !m.over && m.room != nil && spectatorsAllowed(m.room) && !isPlayer(m.players, userID)
	m.mu.Unlock()
	if !watchable {
		return unavailable()
	}
	return true
}
