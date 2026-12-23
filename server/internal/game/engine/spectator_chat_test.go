package engine

import (
	"fmt"
	"testing"
	"time"

	"ola-chat-server/internal/game/protocol"
)

func chatData(envelopes []protocol.OutEnvelope) []protocol.ChatMessageData {
	out := make([]protocol.ChatMessageData, 0, len(envelopes))
	for _, envelope := range envelopes {
		out = append(out, envelope.Data.(protocol.ChatMessageData))
	}
	return out
}

func TestSpectatorChatReachesPlayersAndViewers(t *testing.T) {
	gameEngine, _, emitter, _, match := startThirteenRoomMatch(t)
	defer stopEngineTimers(gameEngine)

	viewer := protocol.PlayerInfo{ID: "viewer", Name: "Người xem"}
	gameEngine.SpectatorChat(match.GameID, viewer, match.ID, "  hay quá  ")

	chats := chatData(emitter.matchMessages(match.ID, protocol.S2CChatMessage))
	if len(chats) != 1 {
		t.Fatalf("viewers got %d chats, want 1", len(chats))
	}
	if got := chats[0]; got.Text != "hay quá" || got.Name != viewer.Name || !got.Spectator || got.MatchID != match.ID {
		t.Fatalf("unexpected spectator chat %+v", got)
	}
	for _, playerID := range []string{"tl-a", "tl-b"} {
		envelope, ok := emitter.last(playerID, protocol.S2CChatMessage)
		if !ok || !envelope.Data.(protocol.ChatMessageData).Spectator {
			t.Fatalf("player %s did not get the spectator chat", playerID)
		}
	}

	gameEngine.SpectatorChat(match.GameID, viewer, match.ID, "spam")
	if code := lastErrorCode(emitter, viewer.ID); code != protocol.ErrorCodeChatRateLimited {
		t.Fatalf("second chat right away: error %q, want %q", code, protocol.ErrorCodeChatRateLimited)
	}
}

func TestSpectatorChatFromAPlayerStaysAPlayerChat(t *testing.T) {
	gameEngine, _, emitter, _, match := startThirteenRoomMatch(t)
	defer stopEngineTimers(gameEngine)

	gameEngine.SpectatorChat(match.GameID, protocol.PlayerInfo{ID: "tl-b", Name: "fake"}, match.ID, "xin chào")
	chats := chatData(emitter.matchMessages(match.ID, protocol.S2CChatMessage))
	if len(chats) != 1 || chats[0].Spectator || chats[0].Name != "tl-b" {
		t.Fatalf("player chat changed: %+v", chats)
	}
}

func TestSpectatorChatNeedsALiveMatch(t *testing.T) {
	gameEngine, _, emitter := newPersistenceTestEngine(newMemoryActiveMatchStore())
	defer stopEngineTimers(gameEngine)

	gameEngine.SpectatorChat("thirteen", protocol.PlayerInfo{ID: "viewer"}, "missing", "alo")
	if code := lastErrorCode(emitter, "viewer"); code != protocol.ErrorCodeNoMatch {
		t.Fatalf("error %q, want %q", code, protocol.ErrorCodeNoMatch)
	}
}

func TestRoomWatcherCanChat(t *testing.T) {
	room := thirteenRoom("watch-room")
	gameEngine, _, emitter := newSeatsTestEngine(t, room)

	viewer := protocol.PlayerInfo{ID: "viewer", Name: "Người xem"}
	gameEngine.WatcherRoomChat(room.GameID, viewer, room.ID, "cho xem với")

	envelope, ok := emitter.last(room.OwnerID, protocol.S2CChatMessage)
	if !ok {
		t.Fatal("owner did not get the watcher chat")
	}
	if got := envelope.Data.(protocol.ChatMessageData); !got.Spectator || got.Name != viewer.Name || got.RoomID != room.ID {
		t.Fatalf("unexpected watcher chat %+v", got)
	}
	if chats := emitter.roomWatcherMessages(room.ID, protocol.S2CChatMessage); len(chats) != 1 {
		t.Fatalf("watchers got %d chats, want 1", len(chats))
	}
}

func TestRoomWatcherChatRespectsSpectatorFlag(t *testing.T) {
	room := thirteenRoom("closed-room", "tl-b")
	room.AllowSpectators = boolPtr(false)
	gameEngine, _, emitter := newSeatsTestEngine(t, room)

	gameEngine.WatcherRoomChat(room.GameID, protocol.PlayerInfo{ID: "viewer", Name: "viewer"}, room.ID, "alo")
	if code := lastErrorCode(emitter, "viewer"); code != protocol.ErrorCodeNotRoomMember {
		t.Fatalf("error %q, want %q", code, protocol.ErrorCodeNotRoomMember)
	}
	if _, ok := emitter.last(room.OwnerID, protocol.S2CChatMessage); ok {
		t.Fatal("owner received chat from a room that refuses spectators")
	}
}

func TestRoomMemberMarkedAsWatcherChatsAsMember(t *testing.T) {
	room := thirteenRoom("member-room", "tl-b")
	gameEngine, _, emitter := newSeatsTestEngine(t, room)

	gameEngine.WatcherRoomChat(room.GameID, protocol.PlayerInfo{ID: "tl-b", Name: "fake"}, room.ID, "mình ngồi đây")
	envelope, ok := emitter.last(room.OwnerID, protocol.S2CChatMessage)
	if !ok {
		t.Fatal("owner did not get the member chat")
	}
	if got := envelope.Data.(protocol.ChatMessageData); got.Spectator || got.Name != "tl-b" {
		t.Fatalf("member chat was treated as a watcher: %+v", got)
	}
}

func TestAllowChatPrunesStaleEntries(t *testing.T) {
	last := make(map[string]time.Time)
	old := time.Now().Add(-time.Minute)
	for i := 0; i < chatRatePruneSize; i++ {
		last[string(rune('a'+i%26))+string(rune(i))] = old
	}
	if !allowChat(last, "fresh", time.Now()) {
		t.Fatal("a fresh sender was rate limited")
	}
	if len(last) != 1 {
		t.Fatalf("stale entries kept: %d", len(last))
	}
}

func TestSpectatorChatFollowsRoomViewerChatFlag(t *testing.T) {
	tests := []struct {
		name       string
		viewerChat *bool
		allowed    bool
	}{
		{name: "absent", allowed: true},
		{name: "on", viewerChat: boolPtr(true), allowed: true},
		{name: "off", viewerChat: boolPtr(false), allowed: false},
	}
	for _, test := range tests {
		for _, fromSnapshot := range []bool{false, true} {
			t.Run(fmt.Sprintf("%s/snapshot=%v", test.name, fromSnapshot), func(t *testing.T) {
				gameEngine, _, emitter, match := startCaroIntegrationMatch(t)
				defer stopEngineTimers(gameEngine)
				match.mu.Lock()
				match.room = &Room{
					ID:              "room-chat",
					GameID:          match.GameID,
					OwnerID:         match.players[0].ID,
					AllowSpectators: boolPtr(true),
					ViewerChat:      test.viewerChat,
				}
				players := append([]protocol.PlayerInfo(nil), match.players...)
				if err := gameEngine.persistMatch(match); err != nil {
					match.mu.Unlock()
					t.Fatalf("persist room: %v", err)
				}
				match.mu.Unlock()
				if fromSnapshot {
					gameEngine.mu.Lock()
					delete(gameEngine.matches, match.ID)
					gameEngine.mu.Unlock()
				}

				box, ok := joinAs(gameEngine, match, "viewer", "sock-1")
				if !ok {
					t.Fatalf("viewer could not join: %+v", box.messages)
				}
				joined := false
				for _, message := range box.messages {
					if message.Type != protocol.S2CSpectateJoined {
						continue
					}
					joined = true
					if got := message.Data.(protocol.SpectateJoinedData).ViewerChat; got != test.allowed {
						t.Fatalf("SPECTATE_JOINED viewerChat=%v, want %v", got, test.allowed)
					}
				}
				if !joined {
					t.Fatalf("no SPECTATE_JOINED: %+v", box.messages)
				}

				gameEngine.SpectatorChat(match.GameID, protocol.PlayerInfo{ID: "viewer", Name: "Người xem"}, match.ID, "alo")
				chats := chatData(emitter.matchMessages(match.ID, protocol.S2CChatMessage))
				_, playerGot := emitter.last(players[0].ID, protocol.S2CChatMessage)
				if test.allowed {
					if len(chats) != 1 || !chats[0].Spectator || !playerGot {
						t.Fatalf("viewer chat should reach the table: viewers %+v, player got %v", chats, playerGot)
					}
					return
				}
				if code := lastErrorCode(emitter, "viewer"); code != protocol.ErrorCodeViewerChatOff {
					t.Fatalf("error %q, want %q", code, protocol.ErrorCodeViewerChatOff)
				}
				if len(chats) != 0 || playerGot {
					t.Fatalf("viewer chat leaked to the table: viewers %+v, player got %v", chats, playerGot)
				}
			})
		}
	}
}

func TestPlayersKeepChattingWhenViewerChatIsOff(t *testing.T) {
	gameEngine, _, emitter, _, match := startThirteenRoomMatch(t)
	defer stopEngineTimers(gameEngine)
	match.mu.Lock()
	match.room.ViewerChat = boolPtr(false)
	match.mu.Unlock()

	gameEngine.SpectatorChat(match.GameID, protocol.PlayerInfo{ID: "tl-b", Name: "fake"}, match.ID, "xin chào")
	chats := chatData(emitter.matchMessages(match.ID, protocol.S2CChatMessage))
	if len(chats) != 1 || chats[0].Spectator || chats[0].Name != "tl-b" {
		t.Fatalf("player chat was blocked or changed: %+v", chats)
	}
}

func TestRoomWatcherChatFollowsViewerChatFlag(t *testing.T) {
	room := thirteenRoom("quiet-room", "tl-b")
	room.ViewerChat = boolPtr(false)
	gameEngine, _, emitter := newSeatsTestEngine(t, room)

	gameEngine.WatcherRoomChat(room.GameID, protocol.PlayerInfo{ID: "viewer", Name: "viewer"}, room.ID, "alo")
	if code := lastErrorCode(emitter, "viewer"); code != protocol.ErrorCodeViewerChatOff {
		t.Fatalf("error %q, want %q", code, protocol.ErrorCodeViewerChatOff)
	}
	if _, ok := emitter.last(room.OwnerID, protocol.S2CChatMessage); ok {
		t.Fatal("owner received chat from a viewer in a room that turned viewer chat off")
	}

	gameEngine.RoomChat(room.GameID, "tl-b", room.ID, "mình ngồi đây")
	if _, ok := emitter.last(room.OwnerID, protocol.S2CChatMessage); !ok {
		t.Fatal("members must still chat when viewer chat is off")
	}
}

func TestCreateRoomCarriesViewerChatFlag(t *testing.T) {
	for _, viewerChat := range []*bool{nil, boolPtr(false), boolPtr(true)} {
		gameEngine, rooms, emitter := newLifecycleTestEngine(newMemoryActiveMatchStore())
		gameEngine.CreateRoomWithOptions(persistenceTestGameID, lifecyclePlayer("owner"), 0, "", 0, RoomOptions{AllowSpectators: boolPtr(true), ViewerChat: viewerChat})
		room := onlyRoom(t, rooms)
		state, found := emitter.last("owner", protocol.S2CRoomState)
		if !found {
			t.Fatal("owner did not get ROOM_STATE")
		}
		sent := state.Data.(protocol.RoomStateData).ViewerChat
		for _, got := range []*bool{room.ViewerChat, sent} {
			if (got == nil) != (viewerChat == nil) || (got != nil && *got != *viewerChat) {
				t.Fatalf("flag %v, want %v", got, viewerChat)
			}
		}
		stopEngineTimers(gameEngine)
	}
}

func roomedCaroMatch(t *testing.T, fromSnapshot bool) (*Engine, *captureEmitter, *Match, []protocol.PlayerInfo) {
	t.Helper()
	gameEngine, _, emitter, match := startCaroIntegrationMatch(t)
	match.mu.Lock()
	match.room = &Room{ID: "room-mod", GameID: match.GameID, OwnerID: match.players[0].ID, AllowSpectators: boolPtr(true)}
	players := append([]protocol.PlayerInfo(nil), match.players...)
	if err := gameEngine.persistMatch(match); err != nil {
		match.mu.Unlock()
		t.Fatalf("persist room: %v", err)
	}
	match.mu.Unlock()
	if fromSnapshot {
		gameEngine.mu.Lock()
		delete(gameEngine.matches, match.ID)
		gameEngine.mu.Unlock()
	}
	return gameEngine, emitter, match, players
}

func TestChatMessagesCarryDistinctIDs(t *testing.T) {
	gameEngine, _, emitter, _, match := startThirteenRoomMatch(t)
	defer stopEngineTimers(gameEngine)

	gameEngine.Chat(match.GameID, "tl-a", match.ID, "một")
	gameEngine.SpectatorChat(match.GameID, protocol.PlayerInfo{ID: "viewer", Name: "viewer"}, match.ID, "hai")
	chats := chatData(emitter.matchMessages(match.ID, protocol.S2CChatMessage))
	if len(chats) != 2 || chats[0].ID == "" || chats[1].ID == "" || chats[0].ID == chats[1].ID {
		t.Fatalf("each chat needs its own id: %+v", chats)
	}

	room := thirteenRoom("id-room", "tl-b")
	roomEngine, _, roomEmitter := newSeatsTestEngine(t, room)
	roomEngine.RoomChat(room.GameID, "tl-b", room.ID, "ba")
	envelope, ok := roomEmitter.last(room.OwnerID, protocol.S2CChatMessage)
	if !ok || envelope.Data.(protocol.ChatMessageData).ID == "" {
		t.Fatalf("room chat needs an id: %+v", envelope)
	}
}

func TestOnlyTheRoomOwnerDeletesMatchChat(t *testing.T) {
	for _, fromSnapshot := range []bool{false, true} {
		t.Run(fmt.Sprintf("snapshot=%v", fromSnapshot), func(t *testing.T) {
			gameEngine, emitter, match, players := roomedCaroMatch(t, fromSnapshot)
			defer stopEngineTimers(gameEngine)
			owner, guest := players[0].ID, players[1].ID

			gameEngine.DeleteChat(match.GameID, guest, match.ID, "msg-1")
			if code := lastErrorCode(emitter, guest); code != protocol.ErrorCodeNotRoomOwner {
				t.Fatalf("guest delete: error %q, want %q", code, protocol.ErrorCodeNotRoomOwner)
			}
			gameEngine.DeleteChat(match.GameID, "viewer", match.ID, "msg-1")
			if code := lastErrorCode(emitter, "viewer"); code != protocol.ErrorCodeNotRoomOwner {
				t.Fatalf("viewer delete: error %q, want %q", code, protocol.ErrorCodeNotRoomOwner)
			}
			if len(emitter.matchMessages(match.ID, protocol.S2CChatDeleted)) != 0 {
				t.Fatal("a refused delete reached the viewers")
			}

			gameEngine.DeleteChat(match.GameID, owner, match.ID, "")
			if code := lastErrorCode(emitter, owner); code != protocol.ErrorCodeInvalidChatMessage {
				t.Fatalf("empty id: error %q, want %q", code, protocol.ErrorCodeInvalidChatMessage)
			}
			gameEngine.DeleteChat(match.GameID, owner, "missing", "msg-1")
			if code := lastErrorCode(emitter, owner); code != protocol.ErrorCodeNoMatch {
				t.Fatalf("missing match: error %q, want %q", code, protocol.ErrorCodeNoMatch)
			}

			gameEngine.DeleteChat(match.GameID, owner, match.ID, "msg-1")
			deleted := emitter.matchMessages(match.ID, protocol.S2CChatDeleted)
			if len(deleted) != 1 || deleted[0].Data.(protocol.ChatDeletedData) != (protocol.ChatDeletedData{MatchID: match.ID, MessageID: "msg-1"}) {
				t.Fatalf("viewers should learn about the delete: %+v", deleted)
			}
			for _, playerID := range []string{owner, guest} {
				if _, ok := emitter.last(playerID, protocol.S2CChatDeleted); !ok {
					t.Fatalf("player %s did not learn about the delete", playerID)
				}
			}
		})
	}
}

func TestQueueMatchHasNoOwnerToModerate(t *testing.T) {
	gameEngine, _, emitter, match := startCaroIntegrationMatch(t)
	defer stopEngineTimers(gameEngine)
	player := match.players[0].ID

	gameEngine.DeleteChat(match.GameID, player, match.ID, "msg-1")
	if code := lastErrorCode(emitter, player); code != protocol.ErrorCodeNotRoomOwner {
		t.Fatalf("delete: error %q, want %q", code, protocol.ErrorCodeNotRoomOwner)
	}
	if gameEngine.SpectateKick(match.GameID, player, match.ID, "viewer") {
		t.Fatal("a match without a room has no owner who can kick")
	}
}

func TestOwnerKicksASpectatorForTheRestOfTheMatch(t *testing.T) {
	for _, fromSnapshot := range []bool{false, true} {
		t.Run(fmt.Sprintf("snapshot=%v", fromSnapshot), func(t *testing.T) {
			gameEngine, emitter, match, players := roomedCaroMatch(t, fromSnapshot)
			defer stopEngineTimers(gameEngine)
			owner, guest := players[0].ID, players[1].ID
			for _, socketID := range []string{"sock-1", "sock-2"} {
				if box, ok := joinAs(gameEngine, match, "viewer", socketID); !ok {
					t.Fatalf("viewer could not join: %+v", box.messages)
				}
			}
			if box, ok := joinAs(gameEngine, match, "quiet", "sock-3"); !ok {
				t.Fatalf("second viewer could not join: %+v", box.messages)
			}

			if gameEngine.SpectateKick(match.GameID, guest, match.ID, "viewer") {
				t.Fatal("a guest must not kick spectators")
			}
			if code := lastErrorCode(emitter, guest); code != protocol.ErrorCodeNotRoomOwner {
				t.Fatalf("guest kick: error %q, want %q", code, protocol.ErrorCodeNotRoomOwner)
			}
			for _, target := range []string{"", guest, "stranger"} {
				if gameEngine.SpectateKick(match.GameID, owner, match.ID, target) {
					t.Fatalf("kick of %q must be refused", target)
				}
				if code := lastErrorCode(emitter, owner); code != protocol.ErrorCodeSpectatorNotFound {
					t.Fatalf("kick of %q: error %q, want %q", target, code, protocol.ErrorCodeSpectatorNotFound)
				}
			}

			if !gameEngine.SpectateKick(match.GameID, owner, match.ID, "viewer") {
				t.Fatalf("owner kick failed: %q", lastErrorCode(emitter, owner))
			}
			left, ok := emitter.last("viewer", protocol.S2CSpectateLeft)
			if !ok || left.Data.(protocol.SpectateLeftData) != (protocol.SpectateLeftData{MatchID: match.ID, Reason: protocol.SpectateLeftReasonKicked}) {
				t.Fatalf("viewer should be told they were kicked: %+v", left)
			}
			list, ok := emitter.last(owner, protocol.S2CSpectators)
			if !ok {
				t.Fatal("owner did not get the new spectator list")
			}
			if viewers := list.Data.(protocol.SpectatorsData).Spectators; len(viewers) != 1 || viewers[0].ID != "quiet" {
				t.Fatalf("only the quiet viewer should remain: %+v", viewers)
			}

			box, ok := joinAs(gameEngine, match, "viewer", "sock-4")
			if ok || box.lastError(t).Code != protocol.ErrorCodeSpectateKicked {
				t.Fatalf("a kicked viewer must not rejoin: ok=%v %+v", ok, box.messages)
			}
			before := len(emitter.matchMessages(match.ID, protocol.S2CChatMessage))
			gameEngine.SpectatorChat(match.GameID, protocol.PlayerInfo{ID: "viewer", Name: "viewer"}, match.ID, "vẫn ở đây")
			if code := lastErrorCode(emitter, "viewer"); code != protocol.ErrorCodeSpectateKicked {
				t.Fatalf("kicked chat: error %q, want %q", code, protocol.ErrorCodeSpectateKicked)
			}
			if after := len(emitter.matchMessages(match.ID, protocol.S2CChatMessage)); after != before {
				t.Fatal("a kicked viewer still reached the table chat")
			}
			gameEngine.SpectatorChat(match.GameID, protocol.PlayerInfo{ID: "quiet", Name: "quiet"}, match.ID, "mình còn đây")
			if after := len(emitter.matchMessages(match.ID, protocol.S2CChatMessage)); after != before+1 {
				t.Fatal("other viewers must keep chatting")
			}
		})
	}
}

func startThirteenTable(t *testing.T, room Room) (*Engine, *captureEmitter, *Match) {
	t.Helper()
	for attempt := 0; attempt < 20; attempt++ {
		gameEngine, rooms, emitter := newPersistenceTestEngine(newMemoryActiveMatchStore())
		if err := rooms.Save(room); err != nil {
			t.Fatal(err)
		}
		gameEngine.StartRoom(room.GameID, room.OwnerID, room.ID)
		if match := onlyMatch(t, gameEngine); match != nil {
			return gameEngine, emitter, match
		}
		stopEngineTimers(gameEngine)
	}
	t.Fatal("every deal ended in an instant win")
	return nil, nil, nil
}

func TestTableSettingsOutliveAnOwnerWhoLeavesMidMatch(t *testing.T) {
	for _, fromSnapshot := range []bool{false, true} {
		t.Run(fmt.Sprintf("snapshot=%v", fromSnapshot), func(t *testing.T) {
			room := thirteenRoom("owner-left", "tl-b", "tl-c")
			room.AllowSpectators = boolPtr(true)
			room.ViewerChat = boolPtr(false)
			gameEngine, emitter, match := startThirteenTable(t, room)
			defer stopEngineTimers(gameEngine)

			gameEngine.ForfeitAndLeave(match.GameID, room.OwnerID, match.ID)
			match.mu.Lock()
			over, ownerGone := match.over, match.room == nil && match.closedRoom != nil
			match.mu.Unlock()
			if over || !ownerGone {
				t.Fatalf("the match should go on without its owner: over=%v ownerGone=%v", over, ownerGone)
			}
			if fromSnapshot {
				gameEngine.mu.Lock()
				delete(gameEngine.matches, match.ID)
				gameEngine.mu.Unlock()
			}

			box, ok := joinAs(gameEngine, match, "viewer", "sock-1")
			if !ok {
				t.Fatalf("viewer could not join: %+v", box.messages)
			}
			if joined := box.last(t, protocol.S2CSpectateJoined).Data.(protocol.SpectateJoinedData); joined.ViewerChat {
				t.Fatal("viewer chat turned itself on when the owner left")
			}
			gameEngine.SpectatorChat(match.GameID, protocol.PlayerInfo{ID: "viewer", Name: "viewer"}, match.ID, "alo")
			if code := lastErrorCode(emitter, "viewer"); code != protocol.ErrorCodeViewerChatOff {
				t.Fatalf("viewer chat: error %q, want %q", code, protocol.ErrorCodeViewerChatOff)
			}
			gameEngine.DeleteChat(match.GameID, room.OwnerID, match.ID, "msg-1")
			if code := lastErrorCode(emitter, room.OwnerID); code != protocol.ErrorCodeNotRoomOwner {
				t.Fatalf("an owner who left must not moderate: error %q", code)
			}
			if gameEngine.SpectateKick(match.GameID, room.OwnerID, match.ID, "viewer") {
				t.Fatal("an owner who left must not kick")
			}
		})
	}
}

func TestPrivateTableStaysPrivateAfterTheOwnerLeaves(t *testing.T) {
	for _, fromSnapshot := range []bool{false, true} {
		t.Run(fmt.Sprintf("snapshot=%v", fromSnapshot), func(t *testing.T) {
			room := thirteenRoom("private-left", "tl-b", "tl-c")
			room.AllowSpectators = boolPtr(false)
			gameEngine, emitter, match := startThirteenTable(t, room)
			defer stopEngineTimers(gameEngine)

			gameEngine.ForfeitAndLeave(match.GameID, room.OwnerID, match.ID)
			if fromSnapshot {
				gameEngine.mu.Lock()
				delete(gameEngine.matches, match.ID)
				gameEngine.mu.Unlock()
			}

			box, ok := joinAs(gameEngine, match, "viewer", "sock-1")
			if ok || box.lastError(t).Code != protocol.ErrorCodeSpectateNotAllowed {
				t.Fatalf("a private table opened up when the owner left: ok=%v %+v", ok, box.messages)
			}
			gameEngine.SpectateList(match.GameID, "lurker")
			list, found := emitter.last("lurker", protocol.S2CSpectateList)
			if !found || len(list.Data.(protocol.SpectateListData).Matches) != 0 {
				t.Fatalf("a private table must stay off the watch list: %+v", list)
			}
		})
	}
}

func TestKickedSpectatorLosesTheVoiceRoom(t *testing.T) {
	room := thirteenRoom("voice-kick", "tl-b")
	room.AllowSpectators = boolPtr(true)
	room.VoiceEnabled = true
	gameEngine, _, match := startThirteenTable(t, room)
	defer stopEngineTimers(gameEngine)
	revoker := &fakeVoiceRevoker{}
	gameEngine.SetVoiceRevoker(revoker)

	if box, ok := joinAs(gameEngine, match, "viewer", "sock-1"); !ok {
		t.Fatalf("viewer could not join: %+v", box.messages)
	}
	if !gameEngine.SpectateKick(match.GameID, room.OwnerID, match.ID, "viewer") {
		t.Fatal("owner kick failed")
	}
	removed, _ := revoker.snapshot()
	if len(removed) != 1 || removed[0] != (voiceRevokeCall{gameID: room.GameID, roomID: room.ID, userID: "viewer"}) {
		t.Fatalf("the kicked viewer should be removed from the voice room: %+v", removed)
	}
}
