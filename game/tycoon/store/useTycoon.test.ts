import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchFoundData, MatchOverData, PlayerInfo, SpectateJoinedData, StateData, UserInfoData } from '../../src/sdk';
import { ARCADE_ATTENTION_REASON } from '@ola/shared/constants';
import { applyMove, newGame, quitPlayer } from '../logic/engine';
import type { GameState, Move, TycoonView } from '../logic/types';
import { viewFor } from '../logic/view';

const sessionHandlers = vi.hoisted(() => new Map<string, Set<(data: unknown) => void>>());
const sessionCalls = vi.hoisted(() => [] as Array<[string, unknown[]]>);
const bridgeCalls = vi.hoisted(() => [] as Array<[string, unknown[]]>);
const walks = vi.hoisted(() => [] as Array<{ seat: number; from: number; count: number; dir?: number; commit: () => void }>);

vi.mock('../../src/sdk', async () => {
  const actual = { ...(await import('../../src/sdk/protocol')), ...(await import('../../src/sdk/progression')), ...(await import('../../src/sdk/voice')) };
  const session = new Proxy(
    {},
    {
      get: (_target, key: string) => {
        if (key === 'then') return undefined;
        if (key.startsWith('on')) {
          return (handler: (data: unknown) => void) => {
            const handlers = sessionHandlers.get(key) ?? new Set();
            handlers.add(handler);
            sessionHandlers.set(key, handlers);
            return () => handlers.delete(handler);
          };
        }
        return (...args: unknown[]) => {
          sessionCalls.push([key, args]);
        };
      },
    },
  );
  const bridge = new Proxy({}, { get: (_target, key: string) => (...args: unknown[]) => void bridgeCalls.push([key, args]) });
  return { ...actual, bridge, joinGame: vi.fn(() => Promise.resolve(session)) };
});

const voiceRooms = vi.hoisted(() => [] as Array<{ connected: boolean; localParticipant: { isMicrophoneEnabled: boolean } }>);

vi.mock('livekit-client', () => {
  class Room {
    connected = false;
    canPlaybackAudio = true;
    remoteParticipants = new Map();
    activeSpeakers = [];
    localParticipant = {
      identity: 'me',
      isMicrophoneEnabled: false,
      getTrackPublication: () => undefined,
      setMicrophoneEnabled: async (on: boolean) => {
        this.localParticipant.isMicrophoneEnabled = on;
      },
    };
    constructor() {
      voiceRooms.push(this);
    }
    on() {
      return this;
    }
    async connect() {
      this.connected = true;
    }
    async disconnect() {
      this.connected = false;
    }
    async startAudio() {
      return undefined;
    }
  }
  const names = new Proxy({}, { get: (_target, key: string) => key });
  return { Room, RoomEvent: names, TrackEvent: names, Track: { Kind: { Audio: 'audio' }, Source: { Microphone: 'microphone' } } };
});

vi.mock('../fx/boardFx', () =>
  Object.fromEntries(
    [
      ['walkPawn', (walk: (typeof walks)[number]) => {
        walks.push(walk);
        walk.commit();
        return Promise.resolve();
      }],
      ...['clearMovingPawns', 'rollDice', 'revealDiceTotal', 'policeWhistle', 'landOnTile', 'payMoney', 'stampDeed', 'tileCallout', 'buildHouse', 'sellHouse', 'celebrateFestival', 'travelWiggle', 'shakeDeck', 'flyCardIn', 'flyCardBack', 'jailDoorClose', 'jailDoorOpen', 'bankruptSeat', 'debtAlarm', 'flipRound', 'showTurnBanner', 'markTurn', 'celebrateResult', 'winBanner'].map((name) => [name, () => Promise.resolve()]),
    ],
  ),
);
vi.mock('../fx/runtime', () => ({ setTempo: () => undefined, sleep: () => Promise.resolve(), hold: () => Promise.resolve() }));
vi.mock('../audio', () => ({ playSound: () => undefined, setSoundEnabled: () => undefined }));

import { turnKey, useTycoon } from './useTycoon';

const emit = (event: string, data: unknown): void => {
  sessionHandlers.get(event)?.forEach((handler) => handler(data));
};

const calls = (name: string) => sessionCalls.filter(([key]) => key === name).map(([, args]) => args);

const players: PlayerInfo[] = [
  { id: 'me', name: 'test5' },
  { id: 'p2', name: 'test2' },
  { id: 'p3', name: 'test3' },
];

const originalState = useTycoon.getState();
let matchCount = 0;
let currentMatch = 'm0';

function startOn(seat: number): GameState {
  const state = newGame(7, players.length);
  state.turn = seat;
  return state;
}

function view(state: GameState, seat: number): TycoonView {
  return { ...viewFor(state, seat), startedAt: Date.now() };
}

async function connect(): Promise<void> {
  useTycoon.getState().init();
  await vi.waitFor(() => expect(sessionHandlers.get('onMatchOver')?.size).toBeGreaterThan(0));
  emit('onUserInfo', { id: 'me', username: 'test5', ken: 1000 } as UserInfoData);
}

async function startMatch(state: GameState, deadline = Date.now() + 30_000, bet?: number): Promise<void> {
  emit('onMatchFound', { matchId: currentMatch, gameId: 'tycoon', players, you: 0, state: view(state, 0), turn: state.turn, deadline, bet } satisfies MatchFoundData<TycoonView>);
  await vi.waitFor(() => expect(useTycoon.getState().replaying).toBe(false));
}

function sendState(state: GameState, lastBy: number, lastMove: Move, deadline = Date.now() + 30_000): void {
  emit('onState', { matchId: currentMatch, state: view(state, 0), turn: state.turn, deadline, lastBy, lastMove } satisfies StateData<TycoonView, Move>);
}

describe('useTycoon online session', () => {
  beforeEach(() => {
    sessionHandlers.clear();
    sessionCalls.length = 0;
    bridgeCalls.length = 0;
    walks.length = 0;
    voiceRooms.length = 0;
    matchCount += 1;
    currentMatch = `m${matchCount}`;
  });

  afterEach(() => {
    useTycoon.getState().dispose();
    useTycoon.setState(originalState, true);
  });

  it('becomes ready with the server profile', async () => {
    await connect();
    expect(useTycoon.getState().online).toBe('ready');
    expect(useTycoon.getState().profile?.username).toBe('test5');
  });

  it('enters the match and uses the server deadline on my turn', async () => {
    await connect();
    const deadline = Date.now() + 25_000;
    await startMatch(startOn(0), deadline);
    const s = useTycoon.getState();
    expect(s.boardMode).toBe('playing');
    expect(s.practice).toBe(false);
    expect(s.myTurn).toBe(true);
    expect(s.deadline).toBe(deadline);
  });

  it('only changes the board when the server sends a state', async () => {
    await connect();
    const first = startOn(0);
    await startMatch(first);
    useTycoon.getState().sendMove({ type: 'ROLL' });
    expect(calls('sendMove')).toEqual([[currentMatch, { type: 'ROLL' }]]);
    expect(useTycoon.getState().view?.moveCount).toBe(first.moveCount);
    expect(useTycoon.getState().movePending).toBe(true);

    const next = applyMove(first, 0, { type: 'ROLL' });
    sendState(next, 0, { type: 'ROLL' });
    await vi.waitFor(() => expect(useTycoon.getState().view?.moveCount).toBe(next.moveCount));
    expect(useTycoon.getState().movePending).toBe(false);
  });

  it('remembers that I acted only for the current turn', async () => {
    await connect();
    const first = startOn(0);
    await startMatch(first);
    const acted = () => useTycoon.getState().actedTurn === turnKey(currentMatch, useTycoon.getState().view);
    expect(acted()).toBe(false);
    useTycoon.getState().sendMove({ type: 'ROLL' });
    expect(acted()).toBe(true);

    const rolled = applyMove(first, 0, { type: 'ROLL' });
    const other = { ...rolled, turn: 1, phase: 'roll' as const };
    sendState(other, 0, { type: 'ROLL' });
    await vi.waitFor(() => expect(useTycoon.getState().view?.turn).toBe(1));
    expect(acted()).toBe(false);
  });

  it('joins voice only for rooms that enabled it and keeps it during the match', async () => {
    vi.stubGlobal('RTCPeerConnection', class {});
    await connect();
    const room = { roomId: 'r1', ownerId: 'me', youId: 'me', bet: 0, locked: false, members: [{ id: 'me', name: 'test5', owner: true, ready: true }] };
    emit('onRoomState', { ...room, voice: false });
    expect(calls('requestVoiceToken')).toEqual([]);

    emit('onRoomState', { ...room, voice: true });
    await vi.waitFor(() => expect(calls('requestVoiceToken')).toEqual([[{ roomId: 'r1' }]]));

    await startMatch(startOn(0));
    expect(useTycoon.getState().boardMode).toBe('playing');
    expect(calls('requestVoiceToken')).toHaveLength(1);
    expect(useTycoon.getState().voice.status).toBe('connecting');
    vi.unstubAllGlobals();
  });

  describe('voice across matches', () => {
    const voiceRoom = { roomId: 'r1', ownerId: 'me', youId: 'me', bet: 0, locked: false, voice: true, members: [{ id: 'me', name: 'test5', owner: true, ready: true }] };
    const grant = { roomId: 'r1', url: 'wss://voice.test', token: 't', canSpeak: true };
    const finish = async (state: GameState): Promise<void> => {
      const over = { ...state, finished: true, winner: 1, endReason: 'rounds' as const };
      emit('onMatchOver', { matchId: currentMatch, reason: 'win', state: view(over, 0), rankings: [{ userId: 'p2', place: 1 }, { userId: 'me', place: 2 }, { userId: 'p3', place: 3 }] } satisfies MatchOverData<TycoonView>);
      emit('onRoomState', { ...voiceRoom, afterMatchId: currentMatch });
      await vi.waitFor(() => expect(useTycoon.getState().result).not.toBeNull());
    };
    const connectVoice = async (): Promise<void> => {
      emit('onVoiceToken', grant);
      await vi.waitFor(() => expect(useTycoon.getState().voice.status).toBe('connected'));
    };

    beforeEach(() => {
      vi.stubGlobal('RTCPeerConnection', class {});
      vi.stubGlobal('document', { getElementById: () => null });
    });
    afterEach(() => {
      useTycoon.getState().dispose();
      vi.unstubAllGlobals();
    });

    it('keeps the mic on through the result screen, the waiting room and the next match', async () => {
      await connect();
      emit('onRoomState', voiceRoom);
      await connectVoice();
      useTycoon.getState().toggleMic();
      await vi.waitFor(() => expect(useTycoon.getState().voice.micOn).toBe(true));

      const state = startOn(0);
      await startMatch(state);
      await finish(state);
      expect(useTycoon.getState().voice).toMatchObject({ status: 'connected', micOn: true });

      useTycoon.getState().playAgain();
      expect(useTycoon.getState().boardMode).toBe('idle');
      expect(useTycoon.getState().voice.micOn).toBe(true);

      currentMatch = `${currentMatch}-next`;
      await startMatch(startOn(0));
      expect(useTycoon.getState().voice).toMatchObject({ status: 'connected', micOn: true });
      expect(calls('requestVoiceToken')).toHaveLength(1);
      expect(voiceRooms.map((room) => room.connected)).toEqual([true]);
    });

    it('leaves voice when leaving the room from the result screen', async () => {
      await connect();
      emit('onRoomState', voiceRoom);
      await connectVoice();
      const state = startOn(0);
      await startMatch(state);
      await finish(state);
      useTycoon.getState().closeResult();
      expect(useTycoon.getState().voice.status).toBe('off');
      expect(voiceRooms.map((room) => room.connected)).toEqual([false]);
    });

    it('leaves voice when the room closes while the result is open', async () => {
      await connect();
      emit('onRoomState', voiceRoom);
      await connectVoice();
      const state = startOn(0);
      await startMatch(state);
      await finish(state);
      emit('onRoomClosed', { roomId: 'r1', reason: 'owner_left' });
      expect(useTycoon.getState().voice.status).toBe('off');
    });

    it('asks for voice by match when the app reloads mid-match and keeps it afterwards', async () => {
      await connect();
      const state = startOn(0);
      emit('onMatchFound', { matchId: currentMatch, gameId: 'tycoon', players, you: 0, state: view(state, 0), turn: 0, deadline: Date.now() + 30_000, resumed: true } satisfies MatchFoundData<TycoonView>);
      expect(calls('requestVoiceToken')).toEqual([[{ matchId: currentMatch }]]);
      await connectVoice();
      await finish(state);
      expect(useTycoon.getState().voice.status).toBe('connected');
      expect(calls('requestVoiceToken')).toHaveLength(1);
    });

    it('hides the mic after a reload when the table has no voice', async () => {
      await connect();
      const state = startOn(0);
      emit('onMatchFound', { matchId: currentMatch, gameId: 'tycoon', players, you: 0, state: view(state, 0), turn: 0, deadline: Date.now() + 30_000, resumed: true } satisfies MatchFoundData<TycoonView>);
      emit('onVoiceToken', { roomId: 'r1', canSpeak: false, error: 'VOICE_DISABLED' });
      expect(useTycoon.getState().voice.status).toBe('off');
    });
  });

  it('walks the pawn tile by tile for card moves and jail, never jumping', async () => {
    await connect();
    const first = startOn(1);
    await startMatch(first);
    const next = { ...first, moveCount: first.moveCount + 1, steps: [
      { kind: 'teleport', by: 1, from: 4, to: 31, passedGo: false },
      { kind: 'teleport', by: 2, from: 29, to: 8 },
      { kind: 'teleport', by: 2, from: 4, to: 8 },
      { kind: 'teleport', by: 1, from: 20, to: 8 },
    ] } as GameState;
    sendState(next, 1, { type: 'CARD_ACK' });
    await vi.waitFor(() => expect(walks).toHaveLength(4));
    expect(walks.map(({ seat, from, count, dir }) => ({ seat, from, count, dir }))).toEqual([
      { seat: 1, from: 4, count: 27, dir: 1 },
      { seat: 2, from: 29, count: 11, dir: 1 },
      { seat: 2, from: 4, count: 4, dir: 1 },
      { seat: 1, from: 20, count: 12, dir: -1 },
    ]);
  });

  it('sends batched moves one by one and stops on an error', async () => {
    await connect();
    await startMatch(startOn(0));
    useTycoon.getState().sendMoves([{ type: 'ROLL' }, { type: 'END_TURN' }]);
    expect(calls('sendMove')).toHaveLength(1);

    const state = startOn(0);
    state.moveCount += 1;
    sendState(state, 0, { type: 'ROLL' });
    await vi.waitFor(() => expect(calls('sendMove')).toHaveLength(2));
    expect(calls('sendMove')[1]).toEqual([currentMatch, { type: 'END_TURN' }]);

    useTycoon.getState().sendMoves([{ type: 'ROLL' }, { type: 'END_TURN' }]);
    emit('onError', { code: 'INVALID_MOVE', message: 'tycoon:wrong_phase' });
    expect(useTycoon.getState().movePending).toBe(false);
    expect(useTycoon.getState().toast).toBe('Chưa đến lúc làm việc này');
  });

  it('collects match chat and reactions with an unread dot', async () => {
    await connect();
    await startMatch(startOn(1));
    emit('onChat', { matchId: currentMatch, userId: 'p2', name: 'test2', text: 'chào', sentAt: 1 });
    emit('onChat', { matchId: 'other', userId: 'p3', name: 'test3', text: 'lạc', sentAt: 2 });
    expect(useTycoon.getState().matchChat.map((m) => m.text)).toEqual(['chào']);
    expect(useTycoon.getState().chatUnread).toBe(true);
    useTycoon.getState().openSheet({ kind: 'chat' });
    expect(useTycoon.getState().chatUnread).toBe(false);

    emit('onReaction', { matchId: currentMatch, userId: 'p3', type: 'HAHA', sentAt: 3 });
    expect(useTycoon.getState().reactionFx).toMatchObject({ seat: 2, type: 'HAHA' });

    useTycoon.getState().sendMatchChat('  ok  ');
    useTycoon.getState().sendReaction('LIKE');
    expect(calls('sendChat')).toEqual([[currentMatch, 'ok']]);
    expect(calls('sendReaction')).toEqual([[currentMatch, 'LIKE']]);
  });

  it('builds the result from server rankings', async () => {
    await connect();
    const state = startOn(1);
    await startMatch(state);
    const over = { ...state, finished: true, winner: 1, endReason: 'rounds' as const };
    emit('onMatchOver', {
      matchId: currentMatch,
      reason: 'win',
      state: view(over, 0),
      rankings: [
        { userId: 'p2', place: 1 },
        { userId: 'me', place: 2 },
        { userId: 'p3', place: 3 },
      ],
      expGains: [{ userId: 'me', exp: 35 }],
    } satisfies MatchOverData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().result).not.toBeNull());
    const result = useTycoon.getState().result!;
    expect(result.rows.map((row) => row.seat)).toEqual([1, 0, 2]);
    expect(result.myPlace).toBe(2);
    expect(result.exp).toBe(35);
    expect(result.kenDelta).toBeUndefined();
    expect(result.rows.every((row) => row.kenDelta === undefined)).toBe(true);
  });

  it('plays the winning move that only arrives inside MATCH_OVER', async () => {
    await connect();
    const state = startOn(1);
    state.tiles = state.tiles.map((t, idx) => ([1, 3, 5].includes(idx) ? { owner: 1, houses: 0 } : t));
    state.players[1].pos = 7;
    state.phase = 'decide';
    await startMatch(state);
    const over = applyMove(state, 1, { type: 'BUY' });
    expect(over.endReason).toBe('line');
    emit('onMatchOver', { matchId: currentMatch, winnerId: 'p2', reason: 'win', state: view(over, 0), rankings: [{ userId: 'p2', place: 1 }, { userId: 'me', place: 2 }, { userId: 'p3', place: 3 }] } satisfies MatchOverData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().result).not.toBeNull());
    const s = useTycoon.getState();
    expect(s.log.some((line) => line.text.startsWith('test2 mua '))).toBe(true);
    expect(s.result).toMatchObject({ reasonText: 'test2 gom trọn thành phố một cạnh bàn', winTiles: [1, 3, 5, 7] });
    s.setReviewing(true);
    expect(useTycoon.getState().toast).toBeNull();
    expect(useTycoon.getState()).toMatchObject({ reviewing: true, boardMode: 'playing' });
  });

  it('tells a timed out player the real reason and warns before it happens', async () => {
    await connect();
    const state = startOn(0);
    await startMatch(state);
    for (const moveCount of [1, 2]) {
      emit('onState', { matchId: currentMatch, state: view({ ...state, moveCount, steps: [] }, 0), turn: 0, deadline: Date.now() + 30_000, lastBy: 0, autoMoved: true });
    }
    await vi.waitFor(() => expect(useTycoon.getState().log.some((line) => line.text.includes('thêm lần nữa sẽ bị loại'))).toBe(true));
    const out = quitPlayer({ ...state, moveCount: 2 }, 0);
    emit('onState', { matchId: currentMatch, state: view(out, 0), turn: out.turn, deadline: Date.now() + 30_000, lastBy: 0 });
    await vi.waitFor(() => expect(useTycoon.getState().notice).not.toBeNull());
    expect(useTycoon.getState().notice?.title).toBe('Bạn hết giờ 3 lần liên tiếp nên bị loại');
  });

  it('shows the bet in the match and KEN for every row of a bet result', async () => {
    await connect();
    const state = startOn(1);
    await startMatch(state, Date.now() + 30_000, 1000);
    expect(useTycoon.getState().matchBet).toBe(1000);
    expect(useTycoon.getState().betFloat).toBeGreaterThan(0);
    const over = { ...state, finished: true, winner: 1, endReason: 'rounds' as const };
    emit('onMatchOver', {
      matchId: currentMatch,
      winnerId: 'p2',
      reason: 'win',
      state: view(over, 0),
      bet: 1000,
      payout: 2850,
      kenDelta: 1850,
      rankings: [
        { userId: 'p2', place: 1 },
        { userId: 'me', place: 2 },
        { userId: 'p3', place: 3 },
      ],
    } satisfies MatchOverData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().result).not.toBeNull());
    const result = useTycoon.getState().result!;
    expect(result.kenDelta).toBe(-1000);
    expect(result.rows.map((row) => row.kenDelta)).toEqual([1850, -1000, -1000]);
  });

  it('shows an aborted match as cancelled instead of a winner', async () => {
    await connect();
    const state = startOn(1);
    await startMatch(state, Date.now() + 30_000, 500);
    emit('onMatchOver', { matchId: currentMatch, reason: 'aborted', state: view(state, 0), bet: 500 } satisfies MatchOverData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().result).not.toBeNull());
    const result = useTycoon.getState().result!;
    expect(result.aborted).toBe(true);
    expect(result.myPlace).toBe(0);
    expect(result.reasonText).toContain('hoàn');
    expect(bridgeCalls.find(([name]) => name === 'gameOver')?.[1][0]).toMatchObject({ won: false });
  });

  it('ignores forfeit once the match is over and leaves the room when exiting', async () => {
    await connect();
    emit('onRoomState', { roomId: 'r1', ownerId: 'p2', youId: 'me', bet: 0, members: [] });
    const state = startOn(1);
    await startMatch(state);
    const over = { ...state, finished: true, winner: 1, endReason: 'rounds' as const };
    emit('onMatchOver', { matchId: currentMatch, reason: 'win', state: view(over, 0), rankings: [{ userId: 'p2', place: 1 }, { userId: 'me', place: 2 }, { userId: 'p3', place: 3 }] } satisfies MatchOverData<TycoonView>);
    useTycoon.getState().forfeitMatch();
    expect(useTycoon.getState().notice).toBeNull();
    useTycoon.getState().exitMatch();
    expect(calls('forfeit')).toHaveLength(0);
    expect(calls('leaveRoom')).toEqual([['r1']]);
    expect(useTycoon.getState().boardMode).toBe('idle');
  });

  it('asks the host for attention on chat from others only', async () => {
    await connect();
    await startMatch(startOn(1));
    const chatAttention = () => bridgeCalls.filter(([key, args]) => key === 'attention' && (args[0] as { reason: string }).reason === ARCADE_ATTENTION_REASON.NewChat);
    emit('onChat', { matchId: currentMatch, userId: 'me', name: 'test5', text: 'mình', sentAt: 1 });
    expect(chatAttention()).toHaveLength(0);
    emit('onChat', { matchId: currentMatch, userId: 'p2', name: 'test2', text: 'chào', sentAt: 2 });
    expect(chatAttention()).toHaveLength(1);
    useTycoon.getState().closeSheet();
    emit('onChat', { matchId: currentMatch, userId: 'w1', name: 'khachxem', text: 'hay quá', sentAt: 3, spectator: true });
    expect(chatAttention()).toHaveLength(1);
    expect(useTycoon.getState().chatUnread).toBe(true);
    expect(useTycoon.getState().matchChat.at(-1)?.spectator).toBe(true);
  });

  it('keeps the board and result when ROOM_SYNC follows a MATCH_OVER on reconnect', async () => {
    await connect();
    const state = startOn(1);
    await startMatch(state);
    const over = { ...state, finished: true, winner: 1, endReason: 'rounds' as const };
    emit('onMatchOver', { matchId: currentMatch, reason: 'win', state: view(over, 0), rankings: [{ userId: 'p2', place: 1 }, { userId: 'me', place: 2 }, { userId: 'p3', place: 3 }] } satisfies MatchOverData<TycoonView>);
    emit('onRoomSync', { roomId: '' });
    await vi.waitFor(() => expect(useTycoon.getState().result).not.toBeNull());
    expect(useTycoon.getState().notice).toBeNull();
    expect(useTycoon.getState().roomsOpen).toBe(false);
    expect(useTycoon.getState().boardMode).toBe('playing');
  });

  it('still drops a player who was away too long', async () => {
    await connect();
    await startMatch(startOn(1));
    emit('onRoomSync', { roomId: '' });
    expect(useTycoon.getState().boardMode).not.toBe('playing');
    expect(useTycoon.getState().notice?.title).toBe('Đã rời ván');
  });

  it('counts spectators for players too', async () => {
    await connect();
    await startMatch(startOn(1));
    emit('onSpectators', { matchId: currentMatch, spectators: [{ id: 'w1', name: 'w1' }, { id: 'w2', name: 'w2' }] });
    expect(useTycoon.getState().spectators).toBe(2);
    emit('onSpectators', { matchId: 'other', spectators: [] });
    expect(useTycoon.getState().spectators).toBe(2);
  });
});

describe('useTycoon practice', () => {
  afterEach(() => {
    useTycoon.getState().dispose();
    useTycoon.setState(originalState, true);
  });

  it('opens the board again for a second bot game in the same session', async () => {
    const bots = [{ id: 'a', vip: 1, level: 'normal' as const }];
    useTycoon.getState().startGame(bots);
    await vi.waitFor(() => expect(useTycoon.getState().boardMode).toBe('playing'));
    const first = useTycoon.getState().matchId;
    useTycoon.getState().startGame(bots);
    await vi.waitFor(() => expect(useTycoon.getState().boardMode).toBe('playing'));
    expect(useTycoon.getState().matchId).not.toBe(first);
  });
});

describe('useTycoon spectating', () => {
  beforeEach(() => {
    sessionHandlers.clear();
    sessionCalls.length = 0;
    matchCount += 1;
    currentMatch = `m${matchCount}`;
  });

  afterEach(() => {
    useTycoon.getState().dispose();
    useTycoon.setState(originalState, true);
  });

  it('watches a match read-only and leaves without forfeiting', async () => {
    await connect();
    expect(useTycoon.getState().watchMatch(currentMatch)).toBe(true);
    expect(calls('spectateJoin')).toEqual([[currentMatch]]);
    const state = startOn(0);
    emit('onSpectateJoined', { matchId: currentMatch, gameId: 'tycoon', players, state: view(state, -1), turn: 0, deadline: Date.now() + 30_000, spectators: 2 } satisfies SpectateJoinedData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().replaying).toBe(false));
    const s = useTycoon.getState();
    expect(s.spectating).toBe(true);
    expect(s.you).toBe(-1);
    expect(s.myTurn).toBe(false);
    expect(s.spectators).toBe(2);

    emit('onConnectionChange', true);
    expect(calls('spectateJoin')).toEqual([[currentMatch], [currentMatch]]);
    emit('onSpectateJoined', { matchId: currentMatch, gameId: 'tycoon', players, state: view(state, -1), turn: 0, deadline: Date.now() + 30_000, spectators: 3 } satisfies SpectateJoinedData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().spectators).toBe(3));
    expect(calls('spectateLeave')).toEqual([]);

    useTycoon.getState().forfeitMatch();
    expect(useTycoon.getState().notice).toBeNull();
    emit('onSpectateLeft', { matchId: currentMatch, reason: 'match_over' });
    expect(useTycoon.getState().spectating).toBe(true);

    useTycoon.getState().exitMatch();
    expect(calls('spectateLeave')).toEqual([[currentMatch]]);
    expect(calls('forfeit')).toEqual([]);
    expect(useTycoon.getState().boardMode).toBe('idle');
    expect(useTycoon.getState().roomsOpen).toBe(true);
  });

  it('marks the result as a spectator result', async () => {
    await connect();
    useTycoon.getState().watchMatch(currentMatch);
    const state = startOn(0);
    emit('onSpectateJoined', { matchId: currentMatch, gameId: 'tycoon', players, state: view(state, -1), turn: 0, deadline: 0, spectators: 1 } satisfies SpectateJoinedData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().replaying).toBe(false));
    const over = { ...state, finished: true, winner: 2, endReason: 'rounds' as const };
    emit('onMatchOver', { matchId: currentMatch, reason: 'win', state: view(over, -1), rankings: [{ userId: 'p3', place: 1 }, { userId: 'me', place: 2 }, { userId: 'p2', place: 3 }] } satisfies MatchOverData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().result).not.toBeNull());
    expect(useTycoon.getState().result).toMatchObject({ spectator: true, myPlace: 0 });
  });

  it('lets a viewer chat only while the table allows it', async () => {
    await connect();
    useTycoon.getState().watchMatch(currentMatch);
    const watchers = players.filter((p) => p.id !== 'me');
    emit('onSpectateJoined', { matchId: currentMatch, gameId: 'tycoon', players: watchers, state: view(startOn(0), -1), turn: 0, deadline: 0, spectators: 1, viewerChat: true } satisfies SpectateJoinedData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().replaying).toBe(false));
    expect(useTycoon.getState().viewerChat).toBe(true);

    useTycoon.getState().sendMatchChat('  hay quá  ');
    expect(calls('sendChat')).toEqual([[currentMatch, 'hay quá']]);
    useTycoon.getState().sendReaction('like');
    expect(calls('sendReaction')).toEqual([]);

    emit('onChat', { matchId: currentMatch, userId: 'me', name: 'test5', text: 'hay quá', sentAt: 1, spectator: true });
    expect(useTycoon.getState().chatUnread).toBe(false);
    emit('onChat', { matchId: currentMatch, userId: 'p2', name: 'test2', text: 'chào', sentAt: 2 });
    expect(useTycoon.getState().chatUnread).toBe(true);
    expect(useTycoon.getState().matchChat).toHaveLength(2);
    expect(bridgeCalls.filter(([key, args]) => key === 'attention' && (args[0] as { reason: string }).reason === ARCADE_ATTENTION_REASON.NewChat)).toHaveLength(0);

    useTycoon.getState().openSheet({ kind: 'chat' });
    emit('onError', { code: 'VIEWER_CHAT_OFF', message: 'this room does not let viewers chat' });
    expect(useTycoon.getState().viewerChat).toBe(false);
    expect(useTycoon.getState().sheet).toBeNull();
    useTycoon.getState().sendMatchChat('nữa');
    expect(calls('sendChat')).toHaveLength(1);
  });

  it('keeps a viewer silent when the table did not turn viewer chat on', async () => {
    await connect();
    useTycoon.getState().watchMatch(currentMatch);
    emit('onSpectateJoined', { matchId: currentMatch, gameId: 'tycoon', players, state: view(startOn(0), -1), turn: 0, deadline: 0, spectators: 1 } satisfies SpectateJoinedData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().replaying).toBe(false));
    expect(useTycoon.getState().viewerChat).toBe(false);
    useTycoon.getState().sendMatchChat('alo');
    expect(calls('sendChat')).toEqual([]);
  });

  it('lets only the table owner delete chat and remove viewers', async () => {
    await connect();
    emit('onMatchFound', { matchId: currentMatch, gameId: 'tycoon', players, you: 0, state: view(startOn(1), 0), turn: 1, deadline: Date.now() + 30_000, roomOwnerId: 'me' } satisfies MatchFoundData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().replaying).toBe(false));
    emit('onSpectators', { matchId: currentMatch, spectators: [{ id: 'w1', name: 'khachxem' }] });
    expect(useTycoon.getState().viewerList).toEqual([{ id: 'w1', name: 'khachxem' }]);

    emit('onChat', { id: 'c1', matchId: currentMatch, userId: 'w1', name: 'khachxem', text: 'spam', sentAt: 1, spectator: true });
    emit('onChat', { id: 'c2', matchId: currentMatch, userId: 'p2', name: 'test2', text: 'chào', sentAt: 2 });
    useTycoon.getState().deleteMatchChat('c1');
    expect(calls('deleteChat')).toEqual([[currentMatch, 'c1']]);
    emit('onChatDeleted', { matchId: 'other', messageId: 'c2' });
    expect(useTycoon.getState().matchChat).toHaveLength(2);
    emit('onChatDeleted', { matchId: currentMatch, messageId: 'c1' });
    expect(useTycoon.getState().matchChat.map((msg) => msg.id)).toEqual(['c2']);

    useTycoon.getState().kickViewer('w1', 'khachxem');
    expect(calls('kickSpectator')).toEqual([]);
    const notice = useTycoon.getState().notice;
    expect(notice).toMatchObject({ kind: 'confirm', okLabel: 'Mời ra' });
    notice?.onOk?.();
    expect(calls('kickSpectator')).toEqual([[currentMatch, 'w1']]);

    useTycoon.getState().openSheet({ kind: 'viewers' });
    emit('onSpectators', { matchId: currentMatch, spectators: [] });
    expect(useTycoon.getState().viewerList).toEqual([]);
    expect(useTycoon.getState().sheet).toBeNull();
  });

  it('keeps guests and viewers from moderating the table', async () => {
    await connect();
    emit('onMatchFound', { matchId: currentMatch, gameId: 'tycoon', players, you: 0, state: view(startOn(1), 0), turn: 1, deadline: Date.now() + 30_000, roomOwnerId: 'p2' } satisfies MatchFoundData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().replaying).toBe(false));
    useTycoon.getState().deleteMatchChat('c1');
    useTycoon.getState().kickViewer('w1', 'khachxem');
    expect(calls('deleteChat')).toEqual([]);
    expect(useTycoon.getState().notice).toBeNull();
  });

  it('sends a kicked viewer back to the table list with a notice', async () => {
    await connect();
    useTycoon.getState().watchMatch(currentMatch);
    emit('onSpectateJoined', { matchId: currentMatch, gameId: 'tycoon', players, state: view(startOn(0), -1), turn: 0, deadline: 0, spectators: 1, viewerChat: true, roomOwnerId: 'p2' } satisfies SpectateJoinedData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().replaying).toBe(false));
    useTycoon.getState().deleteMatchChat('c1');
    expect(calls('deleteChat')).toEqual([]);

    emit('onSpectateLeft', { matchId: currentMatch, reason: 'kicked' });
    const s = useTycoon.getState();
    expect(s.spectating).toBe(false);
    expect(s.boardMode).toBe('idle');
    expect(s.roomsOpen).toBe(true);
    expect(s.notice).toMatchObject({ title: 'Đã bị mời ra' });
  });

  it('leaves the board when a rejoin is refused because the viewer was kicked', async () => {
    await connect();
    useTycoon.getState().watchMatch(currentMatch);
    emit('onSpectateJoined', { matchId: currentMatch, gameId: 'tycoon', players, state: view(startOn(0), -1), turn: 0, deadline: 0, spectators: 1, viewerChat: true, roomOwnerId: 'p2' } satisfies SpectateJoinedData<TycoonView>);
    await vi.waitFor(() => expect(useTycoon.getState().replaying).toBe(false));

    emit('onError', { code: 'SPECTATE_KICKED', message: 'the room owner removed you from this match' });
    const s = useTycoon.getState();
    expect(s.spectating).toBe(false);
    expect(s.boardMode).toBe('idle');
    expect(s.roomsOpen).toBe(true);
    expect(s.notice).toMatchObject({ title: 'Đã bị mời ra' });
  });

  it('forgets the viewer chat permission when a played match starts', async () => {
    await connect();
    useTycoon.setState({ viewerChat: true });
    await startMatch(startOn(1));
    expect(useTycoon.getState().viewerChat).toBe(false);
  });
});
