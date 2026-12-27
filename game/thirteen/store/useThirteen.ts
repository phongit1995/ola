import { create } from 'zustand';
import { ARCADE_ATTENTION_REASON } from '@ola/shared/constants';
import {
  bridge,
  createVoiceClient,
  GameAuthenticationExpiredError,
  GameAuthenticationRequiredError,
  joinGame,
  VOICE_IDLE,
  type GameSession,
  type VoiceClient,
  type VoiceState,
  type VoiceTarget,
} from '../../src/sdk';
import type {
  ChatMessageData,
  ExpGainEntry,
  LeaderboardEntry,
  LeaderboardPeriod,
  MatchFoundData,
  MatchHistoryEntry,
  MatchOverData,
  PlayerInfo,
  RankingEntry,
  RoomInfo,
  RoomStateData,
  SpectateJoinedData,
  SpectatorsData,
  StateData,
  UserInfoData,
} from '../../src/sdk';
import { GAME_ERROR_CODE, SPECTATE_LEFT_REASON } from '../../src/sdk/protocol';
import { GAME_ID, SPECTATOR_SEAT } from '../logic/constants.gen';
import { sortHand } from '../logic/cards';
import { detectCombo, type Combo } from '../logic/combos';
import { canBeat } from '../logic/beats';
import { hintPlays } from '../logic/hints';
import { RecentMatchIds } from '../logic/recent-match-ids';
import { decodeServerState, type ServerMove, type ServerPlay, type ServerState, type ServerStep } from '../logic/server-types';
import { canModerateTable } from '../helpers/chat';
import { errorText, roomClosedText } from '../helpers/errorText';
import type { BotSetupItem } from '../helpers/practice';
import { MIN_ROOM_SEATS, ROOM_SEATS } from '../helpers/room';
import { createPracticeSession } from '../practice';
import { bindVoiceClient, toggleVoiceMic } from '../../src/ui/voice';
import { CHAT_BUBBLE_MS, receiveMatchChat, type SeatChatBubble } from './matchChat';

export type Phase = 'connecting' | 'lobby' | 'room' | 'table';

export interface SeatReaction {
  seat: number;
  type: string;
  key: number;
}

export interface TableEvent {
  kind: 'play' | 'pass';
  seat: number;
  at: number;
}

export type LobbyOverlay = 'history' | 'leaderboard';

export interface RecordList<T> {
  items: T[];
  loading: boolean;
  error: string | null;
}

export interface LeaderboardView extends RecordList<LeaderboardEntry> {
  period: LeaderboardPeriod;
  from: number;
}

export interface ViewerKickRequest {
  matchId: string;
  userId: string;
  name: string;
}

export interface MatchResult {
  rankings: RankingEntry[];
  expGains?: ExpGainEntry[];
  winnerId?: string;
  reason: string;
  instantWin?: string;
  congIds?: string[];
}

interface ThirteenStore {
  phase: Phase;
  user: UserInfoData | null;
  practice: BotSetupItem[] | null;
  spectating: boolean;
  watchPendingId: string;
  watchingRoomId: string;
  watchedRoom: RoomStateData | null;
  spectators: SpectatorsData | null;
  viewerChat: boolean;
  viewerKick: ViewerKickRequest | null;
  rooms: RoomInfo[];
  room: RoomStateData | null;
  roomChat: ChatMessageData[];
  matchId: string;
  roomOwnerId: string;
  you: number;
  players: PlayerInfo[];
  hand: number[];
  selected: number[];
  handCounts: number[];
  table: ServerPlay | null;
  lastPlaySeat: number;
  passed: boolean[];
  quit: boolean[];
  finishOrder: number[];
  cong: number[];
  turn: number;
  deadlineAt: number;
  animating: boolean;
  movePending: boolean;
  require3s: boolean;
  openingLead: boolean;
  chopFx: number;
  tableEvent: TableEvent | null;
  passFxSeat: number;
  finishFx: { seat: number; place: number } | null;
  congFx: number | null;
  revealHands: number[][] | null;
  dealing: boolean;
  matchChat: ChatMessageData[];
  chatOpen: boolean;
  chatUnread: number;
  chatBubbles: SeatChatBubble[];
  reactions: SeatReaction[];
  awaySeats: Record<number, number>;
  selfDisconnected: boolean;
  offline: boolean;
  result: MatchResult | null;
  notice: string | null;
  toast: string | null;
  confirmExit: boolean;
  overlay: LobbyOverlay | null;
  history: RecordList<MatchHistoryEntry>;
  leaderboard: LeaderboardView;
  voice: VoiceState;
  init(): void;
  dispose(): void;
  startPractice(bots: BotSetupItem[]): void;
  refreshRooms(): void;
  createRoom(password: string, bet: number, voice?: boolean, viewerChat?: boolean): void;
  joinRoom(room: RoomInfo, password?: string): void;
  leaveRoom(): void;
  setReady(ready: boolean): void;
  startRoom(): void;
  kickMember(userId: string): void;
  setRoomSeats(maxPlayers: number): void;
  watchRoom(room: RoomInfo): void;
  stopWatching(): void;
  joinWatchedRoom(): void;
  toggleCard(card: number): void;
  clearSelection(): void;
  suggestPlay(): void;
  playSelected(): void;
  passTurn(): void;
  sendChat(text: string): void;
  deleteChat(messageId: string): void;
  requestViewerKick(userId: string, name: string): void;
  cancelViewerKick(): void;
  confirmViewerKick(): void;
  sendRoomChatText(text: string): void;
  sendReaction(type: string): void;
  setChatOpen(open: boolean): void;
  requestExit(): void;
  cancelExit(): void;
  confirmExitNow(): void;
  closeResult(stayInRoom: boolean): void;
  dismissNotice(): void;
  showToast(text: string): void;
  openHistory(): void;
  retryHistory(): void;
  openLeaderboard(): void;
  setLeaderboardPeriod(period: LeaderboardPeriod): void;
  closeOverlay(): void;
  toggleMic(): void;
  toggleSpeaker(): void;
  togglePeerMuted(userId: string): void;
  selectedCombo(): Combo | null;
  canPlaySelected(): boolean;
}

const STEP_MS: Record<string, number> = {
  deal: 1500,
  play: 450,
  pass: 350,
  clear: 500,
  finish: 700,
  instant: 900,
};

const MATCH_OVER_SETTLE_MS = 600;
const CONNECT_ERROR_NOTICE_AFTER = 5;
const REVEAL_HANDS_MS = 3600;

interface FinalSnapshot {
  present: boolean;
  hands: number[][] | null;
  table: ServerPlay | null;
  passed: boolean[] | null;
  quit: boolean[] | null;
  finishOrder: number[] | null;
  cong: number[];
  moveCount: number;
  steps: ServerStep[];
  instantWin?: string;
}

const integers = (raw: unknown): number[] | null =>
  Array.isArray(raw) ? raw.filter((value): value is number => Number.isInteger(value)) : null;

const flags = (raw: unknown): boolean[] | null => (Array.isArray(raw) ? raw.map(Boolean) : null);

function parseFinalSnapshot(raw: unknown): FinalSnapshot {
  const present = raw != null && typeof raw === 'object';
  const state = (present ? raw : {}) as Record<string, unknown>;
  const table = state.table as { cards?: unknown; by?: unknown } | null | undefined;
  const tableCards = integers(table?.cards);
  return {
    present,
    hands: Array.isArray(state.hands) ? state.hands.map((hand) => integers(hand) ?? []) : null,
    table: tableCards && tableCards.length > 0 && Number.isInteger(table?.by) ? { cards: tableCards, by: table!.by as number } : null,
    passed: flags(state.passed),
    quit: flags(state.quit),
    finishOrder: integers(state.finishOrder),
    cong: integers(state.cong) ?? [],
    moveCount: typeof state.moveCount === 'number' ? state.moveCount : 0,
    steps: Array.isArray(state.steps) ? (state.steps as ServerStep[]) : [],
    instantWin: typeof state.instantWin === 'string' ? state.instantWin : undefined,
  };
}

const hasCardsLeft = (hands: number[][] | null): hands is number[][] => hands != null && hands.some((hand) => hand.length > 0);

const matchEndFxReset = {
  cong: [] as number[],
  congFx: null,
  revealHands: null,
} satisfies Partial<ThirteenStore>;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export const RECORD_REQUEST_TIMEOUT_MS = 8000;
const RECORD_OFFLINE_TEXT = 'Chưa kết nối được máy chủ trò chơi.';
const RECORD_TIMEOUT_TEXT = 'Máy chủ chưa trả lời, hãy thử lại.';
const RECORD_SERVER_ERROR_TEXT = 'Máy chủ đang bận, hãy thử lại sau ít phút.';
const WATCH_ENDED_TEXT = 'Ván đấu bạn đang xem đã kết thúc.';
const WATCHED_ROOM_GONE_TEXT = 'Bàn bạn đang xem đã giải tán.';
const WATCH_KICKED_TEXT = 'Chủ bàn đã mời bạn ra khỏi ván này.';
const WATCH_FAILURE_CODES: ReadonlySet<string> = new Set([
  GAME_ERROR_CODE.MatchNotFound,
  GAME_ERROR_CODE.SpectateFailed,
  GAME_ERROR_CODE.SpectateFull,
  GAME_ERROR_CODE.SpectateNotAllowed,
  GAME_ERROR_CODE.SpectateNotSupported,
  GAME_ERROR_CODE.SpectateKicked,
]);

export const useThirteen = create<ThirteenStore>()((set, get, api) => {
  const refs = {
    session: null as GameSession<ServerState, ServerMove> | null,
    practice: null as GameSession<ServerState, ServerMove> | null,
    unsubs: [] as Array<() => void>,
    replayChain: Promise.resolve(),
    replayEpoch: 0,
    handledMatchOvers: new RecentMatchIds(),
    handledMatchStarts: new RecentMatchIds(),
    leftMatchId: '',
    matchRoomId: '',
    matchRoomVoice: false,
    voice: null as VoiceClient | null,
    connectErrors: 0,
    watchRequest: '',
    toastTimer: 0,
    historyTimer: 0 as ReturnType<typeof setTimeout> | 0,
    leaderboardTimer: 0 as ReturnType<typeof setTimeout> | 0,
    appliedMoveCount: -1,
    disposed: false,
  };

  const clearRecordTimers = (): void => {
    if (refs.historyTimer) clearTimeout(refs.historyTimer);
    if (refs.leaderboardTimer) clearTimeout(refs.leaderboardTimer);
    refs.historyTimer = 0;
    refs.leaderboardTimer = 0;
  };

  const requestHistory = (): void => {
    if (refs.historyTimer) clearTimeout(refs.historyTimer);
    refs.historyTimer = 0;
    const session = refs.session;
    if (!session) {
      set((s) => ({ history: { ...s.history, loading: false, error: RECORD_OFFLINE_TEXT } }));
      return;
    }
    set((s) => ({ history: { ...s.history, loading: true, error: null } }));
    session.getHistory();
    refs.historyTimer = setTimeout(() => {
      refs.historyTimer = 0;
      if (!get().history.loading) return;
      set((s) => ({ history: { ...s.history, loading: false, error: RECORD_TIMEOUT_TEXT } }));
    }, RECORD_REQUEST_TIMEOUT_MS);
  };

  const requestLeaderboard = (period: LeaderboardPeriod): void => {
    if (refs.leaderboardTimer) clearTimeout(refs.leaderboardTimer);
    refs.leaderboardTimer = 0;
    const session = refs.session;
    if (!session) {
      set((s) => ({ leaderboard: { ...s.leaderboard, period, items: [], loading: false, error: RECORD_OFFLINE_TEXT } }));
      return;
    }
    set((s) => ({ leaderboard: { ...s.leaderboard, period, from: 0, items: [], loading: true, error: null } }));
    session.getLeaderboard(period);
    refs.leaderboardTimer = setTimeout(() => {
      refs.leaderboardTimer = 0;
      const board = get().leaderboard;
      if (!board.loading || board.period !== period) return;
      set({ leaderboard: { ...board, loading: false, error: RECORD_TIMEOUT_TEXT } });
    }, RECORD_REQUEST_TIMEOUT_MS);
  };

  const closeOverlay = (): void => {
    if (!get().overlay) return;
    clearRecordTimers();
    set((s) => ({
      overlay: null,
      history: { ...s.history, loading: false },
      leaderboard: { ...s.leaderboard, loading: false },
    }));
  };

  const matchSession = (): GameSession<ServerState, ServerMove> | null => refs.practice ?? refs.session;

  const voiceTarget = (s: ThirteenStore): VoiceTarget | null => {
    if (s.practice) return null;
    if (s.phase === 'room') {
      if (s.room) return s.room.voice ? { roomId: s.room.roomId, speak: true } : null;
      if (s.watchingRoomId && s.watchedRoom?.roomId === s.watchingRoomId && s.watchedRoom.voice) {
        return { roomId: s.watchingRoomId, speak: false };
      }
      return null;
    }
    if (s.phase !== 'table' || !s.matchId) return null;
    if (s.spectating) {
      const roomId = s.watchingRoomId || s.rooms.find((room) => room.matchId === s.matchId)?.id || '';
      const known = s.watchedRoom?.roomId === roomId ? s.watchedRoom.voice : s.rooms.find((room) => room.id === roomId)?.voice;
      if (known === false) return null;
      return { ...(roomId ? { roomId } : {}), matchId: s.matchId, speak: false };
    }
    if (!refs.matchRoomId || !(refs.matchRoomVoice || s.room?.voice)) return null;
    return { roomId: refs.matchRoomId, matchId: s.matchId, speak: true };
  };

  const attachVoice = (session: GameSession<ServerState, ServerMove>): void => {
    const voice = createVoiceClient(session);
    refs.voice = voice;
    refs.unsubs.push(
      bindVoiceClient(voice, {
        target: () => voiceTarget(get()),
        current: () => get().voice,
        apply: (state) => set({ voice: state }),
        notify: (text) => get().showToast(text),
        watch: api.subscribe,
      }),
    );
  };

  const stopPractice = (): void => {
    refs.practice?.disconnect();
    refs.practice = null;
    set({ practice: null });
  };

  const queueReplay = (fn: () => Promise<void>): void => {
    refs.replayChain = refs.replayChain.then(fn).catch(() => undefined);
  };

  const toPerfDeadline = (deadline: number): number => performance.now() + (deadline - Date.now());

  const snapState = (state: ServerState, turn: number, deadline: number): void => {
    refs.appliedMoveCount = state.moveCount;
    set((s) => ({
      you: state.you,
      hand: sortHand(state.yourHand),
      selected: s.selected.filter((card) => state.yourHand.includes(card)),
      handCounts: state.handCounts,
      table: state.table ?? null,
      lastPlaySeat: state.table?.by ?? -1,
      passed: state.passed,
      quit: state.quit,
      finishOrder: state.finishOrder,
      cong: state.cong ?? [],
      require3s: state.require3s,
      openingLead: Boolean(state.ledByWinner) && state.moveCount === 0 && turn === state.starter,
      turn,
      deadlineAt: toPerfDeadline(deadline),
      movePending: false,
      animating: false,
      dealing: false,
    }));
    if (get().spectating) return;
    const mine = turn === state.you;
    bridge.turnChanged({ yourTurn: mine, deadline });
    if (mine) bridge.attention({ reason: ARCADE_ATTENTION_REASON.YourTurn });
  };

  const replayStep = async (step: ServerStep, you: number): Promise<void> => {
    switch (step.kind) {
      case 'deal':
        set({ dealing: true });
        await sleep(STEP_MS.deal);
        set({ dealing: false });
        return;
      case 'play':
        set({
          table: { cards: step.cards ?? [], by: step.by },
          lastPlaySeat: step.by,
          tableEvent: { kind: 'play', seat: step.by, at: Date.now() },
          ...(step.chop ? { chopFx: Date.now() } : {}),
        });
        if (step.by !== you) {
          set((s) => ({
            handCounts: s.handCounts.map((count, i) => (i === step.by ? Math.max(0, count - (step.cards?.length ?? 0)) : count)),
          }));
        }
        await sleep(step.chop ? STEP_MS.play + 400 : STEP_MS.play);
        return;
      case 'pass':
        set({ passFxSeat: step.by, tableEvent: { kind: 'pass', seat: step.by, at: Date.now() } });
        set((s) => ({ passed: s.passed.map((p, i) => (i === step.by ? true : p)) }));
        await sleep(STEP_MS.pass);
        set({ passFxSeat: -1 });
        return;
      case 'clear':
        await sleep(STEP_MS.clear);
        set({ table: null, passed: get().passed.map(() => false) });
        return;
      case 'finish':
        set({ finishFx: { seat: step.by, place: step.place ?? 0 } });
        await sleep(STEP_MS.finish);
        set({ finishFx: null });
        return;
      case 'cong':
        set((s) => ({ cong: s.cong.includes(step.by) ? s.cong : [...s.cong, step.by], congFx: step.by }));
        await sleep(STEP_MS.finish);
        set({ congFx: null });
        return;
      case 'instant':
        await sleep(STEP_MS.instant);
        return;
      default:
        return;
    }
  };

  const handleState = async (data: StateData<ServerState, ServerMove>): Promise<void> => {
    if (get().matchId !== data.matchId) return;
    const epoch = refs.replayEpoch;
    let state: ServerState;
    try {
      state = decodeServerState(data.state);
    } catch {
      return;
    }
    set({ animating: true });
    const fast = state.you >= 0 && data.lastBy === state.you;
    for (const step of state.steps ?? []) {
      if (refs.replayEpoch !== epoch || get().matchId !== data.matchId) return;
      if (fast && step.kind === 'play') {
        set({
          table: { cards: step.cards ?? [], by: step.by },
          lastPlaySeat: step.by,
          tableEvent: { kind: 'play', seat: step.by, at: Date.now() },
        });
        continue;
      }
      await replayStep(step, state.you);
    }
    if (refs.replayEpoch !== epoch || get().matchId !== data.matchId) return;
    snapState(state, data.turn, data.deadline);
  };

  const startMatch = (data: MatchFoundData<ServerState>): void => {
    let state: ServerState;
    try {
      state = decodeServerState(data.state);
    } catch {
      return;
    }
    refs.replayEpoch += 1;
    const epoch = refs.replayEpoch;
    const fresh = refs.handledMatchStarts.mark(data.matchId);
    closeOverlay();
    if (data.matchId === refs.leftMatchId) refs.leftMatchId = '';
    const room = get().room;
    if (room) {
      refs.matchRoomId = room.roomId;
      refs.matchRoomVoice = room.voice === true;
    } else if (fresh) {
      refs.matchRoomId = '';
      refs.matchRoomVoice = false;
    }
    set({
      phase: 'table',
      matchId: data.matchId,
      room: null,
      roomOwnerId: data.roomOwnerId ?? '',
      players: data.players,
      you: data.you,
      selected: [],
      matchChat: [],
      chatUnread: 0,
      chatBubbles: [],
      reactions: [],
      awaySeats: {},
      result: null,
      selfDisconnected: false,
      tableEvent: null,
      viewerKick: null,
      ...matchEndFxReset,
    });
    if (data.resumed || !fresh) {
      queueReplay(async () => {
        if (refs.replayEpoch !== epoch) return;
        snapState(state, data.turn, data.deadline);
      });
      return;
    }
    bridge.attention({ reason: ARCADE_ATTENTION_REASON.MatchStarted });
    queueReplay(async () => {
      if (refs.replayEpoch !== epoch) return;
      set({ animating: true, hand: sortHand(state.yourHand), handCounts: state.handCounts, table: null });
      for (const step of state.steps ?? []) {
        if (refs.replayEpoch !== epoch) return;
        await replayStep(step, state.you);
      }
      if (refs.replayEpoch !== epoch) return;
      snapState(state, data.turn, data.deadline);
    });
  };

  const startSpectate = (data: SpectateJoinedData<ServerState>): void => {
    let state: ServerState;
    try {
      state = decodeServerState(data.state);
    } catch {
      return;
    }
    const rejoined = get().spectating && get().matchId === data.matchId;
    refs.watchRequest = '';
    refs.replayEpoch += 1;
    const epoch = refs.replayEpoch;
    refs.matchRoomId = '';
    closeOverlay();
    set({
      phase: 'table',
      spectating: true,
      viewerChat: data.viewerChat !== false,
      viewerKick: null,
      watchPendingId: '',
      matchId: data.matchId,
      room: null,
      ...(get().watchingRoomId ? {} : { roomChat: [] }),
      roomOwnerId: data.roomOwnerId ?? '',
      players: data.players,
      you: SPECTATOR_SEAT,
      hand: [],
      selected: [],
      awaySeats: {},
      result: null,
      selfDisconnected: false,
      tableEvent: null,
      ...(rejoined ? {} : matchEndFxReset),
      ...(rejoined ? {} : { matchChat: [], chatOpen: false, chatUnread: 0, chatBubbles: [], reactions: [] }),
    });
    queueReplay(async () => {
      if (refs.replayEpoch !== epoch) return;
      snapState(state, data.turn, data.deadline);
    });
  };

  const watchedTableReset = {
    spectating: false,
    viewerChat: true,
    watchPendingId: '',
    spectators: null,
    matchId: '',
    result: null,
    players: [],
    you: 0,
    hand: [],
    selected: [],
    table: null,
    matchChat: [],
    chatOpen: false,
    chatUnread: 0,
    chatBubbles: [],
    reactions: [],
    awaySeats: {},
    animating: false,
    selfDisconnected: false,
    ...matchEndFxReset,
  } satisfies Partial<ThirteenStore>;

  const leaveWatchedMatch = (): void => {
    const s = get();
    refs.watchRequest = '';
    refs.replayEpoch += 1;
    if (s.spectating && s.matchId) refs.session?.spectateLeave(s.matchId);
  };

  const dropRoomWatch = (): void => {
    if (get().watchingRoomId) refs.session?.roomUnwatch();
    set({ watchingRoomId: '', watchedRoom: null });
  };

  const leaveSpectating = (message?: { notice?: string; toast?: string }): void => {
    leaveWatchedMatch();
    dropRoomWatch();
    set({ ...watchedTableReset, phase: 'lobby', roomChat: [], ...(message?.notice ? { notice: message.notice } : {}) });
    if (message?.toast) get().showToast(message.toast);
    refs.session?.listRooms();
  };

  const watchFailureText = (code: string): string => {
    if (code === GAME_ERROR_CODE.MatchNotFound) return WATCH_ENDED_TEXT;
    return code === GAME_ERROR_CODE.SpectateKicked ? WATCH_KICKED_TEXT : errorText(code);
  };

  const viewerChatRefused = (): void => {
    const s = get();
    if (s.spectating) set({ viewerChat: false });
    if (s.watchedRoom && s.watchedRoom.roomId === s.watchingRoomId) set({ watchedRoom: { ...s.watchedRoom, viewerChat: false } });
  };

  const followWatchedRoom = (): void => {
    const s = get();
    if (s.phase !== 'room' || !s.watchingRoomId || s.watchPendingId || !refs.session) return;
    const info = s.rooms.find((room) => room.id === s.watchingRoomId);
    if (info?.status !== 'playing' || !info.matchId || refs.handledMatchOvers.has(info.matchId)) return;
    refs.watchRequest = info.matchId;
    set({ watchPendingId: info.matchId });
    refs.session.spectateJoin(info.matchId);
  };

  const enterWatchedRoom = (): void => {
    if (!get().watchedRoom) {
      leaveSpectating({ toast: WATCH_ENDED_TEXT });
      return;
    }
    leaveWatchedMatch();
    set({ ...watchedTableReset, phase: 'room' });
    followWatchedRoom();
  };

  const watchedRoomGone = (): void => {
    if (get().phase === 'room') {
      leaveSpectating({ toast: WATCHED_ROOM_GONE_TEXT });
      return;
    }
    dropRoomWatch();
  };

  const applyFinalSnapshot = (final: FinalSnapshot): void => {
    refs.appliedMoveCount = Math.max(refs.appliedMoveCount, final.moveCount);
    set((s) => ({
      ...(final.hands
        ? {
            handCounts: final.hands.map((hand) => hand.length),
            hand: s.you >= 0 && final.hands[s.you] ? sortHand(final.hands[s.you]) : s.hand,
          }
        : {}),
      table: final.table,
      lastPlaySeat: final.table?.by ?? -1,
      ...(final.passed ? { passed: final.passed } : {}),
      ...(final.quit ? { quit: final.quit } : {}),
      ...(final.finishOrder ? { finishOrder: final.finishOrder } : {}),
      cong: final.cong,
      selected: [],
      turn: -1,
      deadlineAt: 0,
      movePending: false,
      animating: true,
    }));
  };

  const handleMatchOver = (data: MatchOverData<unknown>): void => {
    if (data.matchId === refs.leftMatchId) return;
    if (!refs.handledMatchOvers.mark(data.matchId)) return;
    if (get().matchId && get().matchId !== data.matchId) return;
    const final = parseFinalSnapshot(data.state);
    const epoch = refs.replayEpoch;
    queueReplay(async () => {
      if (refs.replayEpoch !== epoch) return;
      set({ animating: true, movePending: false, selected: [], turn: -1, deadlineAt: 0 });
      if (final.moveCount > refs.appliedMoveCount) {
        const you = get().you;
        for (const step of final.steps) {
          if (refs.replayEpoch !== epoch) return;
          await replayStep(step, you);
        }
      }
      if (refs.replayEpoch !== epoch) return;
      if (final.present) applyFinalSnapshot(final);
      await sleep(MATCH_OVER_SETTLE_MS);
      if (refs.replayEpoch !== epoch) return;
      if (hasCardsLeft(final.hands)) {
        set({ revealHands: final.hands });
        await sleep(REVEAL_HANDS_MS);
        if (refs.replayEpoch !== epoch) return;
      }
      if (get().spectating) {
        if (get().watchingRoomId) enterWatchedRoom();
        else leaveSpectating({ toast: WATCH_ENDED_TEXT });
        return;
      }
      const me = get().user?.id;
      const myEntry = data.rankings?.find((entry) => entry.userId === me);
      set({
        result: {
          rankings: data.rankings ?? [],
          expGains: data.expGains ?? [],
          winnerId: data.winnerId,
          reason: data.reason,
          instantWin: final.instantWin,
          congIds: final.cong.map((seat) => get().players[seat]?.id).filter((id): id is string => !!id),
        },
        animating: false,
        movePending: false,
        viewerKick: null,
      });
      bridge.gameOver({
        matchId: data.matchId,
        winnerId: data.winnerId,
        reason: data.reason,
        won: data.winnerId != null && data.winnerId === me,
      });
      bridge.attention({ reason: ARCADE_ATTENTION_REASON.GameOver });
      if (myEntry && !get().practice) bridge.refreshUser();
    });
  };

  const bindMatch = (source: GameSession<ServerState, ServerMove>): Array<() => void> => {
    const active = (): boolean => source === matchSession();
    return [
      source.onMatchFound((data) => {
        if (!active()) {
          if (source !== refs.session) return;
          stopPractice();
          get().showToast('Bạn đang có ván thật, đã chuyển về bàn');
        }
        startMatch(data);
      }),
      source.onState((data) => {
        if (active()) queueReplay(() => handleState(data));
      }),
      source.onMatchOver((data) => {
        if (active()) handleMatchOver(data);
      }),
      source.onChat((data) => {
        if (data.roomId) {
          if (source === refs.session) set((s) => ({ roomChat: [...s.roomChat.slice(-49), data] }));
          return;
        }
        if (!active() || (data.matchId && data.matchId !== get().matchId)) return;
        const key = Date.now() + Math.random();
        set((s) => receiveMatchChat(s, data, key));
        window.setTimeout(() => {
          set((s) => ({ chatBubbles: s.chatBubbles.filter((bubble) => bubble.key !== key) }));
        }, CHAT_BUBBLE_MS);
        if (data.userId !== get().user?.id && !data.spectator && !get().spectating) bridge.attention({ reason: ARCADE_ATTENTION_REASON.NewChat });
      }),
      source.onChatDeleted((data) => {
        if (!active() || data.matchId !== get().matchId) return;
        set((s) => ({ matchChat: s.matchChat.filter((msg) => msg.id !== data.messageId) }));
      }),
      source.onReaction((data) => {
        if (!active()) return;
        const seat = get().players.findIndex((p) => p.id === data.userId);
        if (seat < 0) return;
        const key = Date.now() + Math.random();
        set((s) => ({ reactions: [...s.reactions.slice(-5), { seat, type: data.type, key }] }));
        window.setTimeout(() => {
          set((s) => ({ reactions: s.reactions.filter((r) => r.key !== key) }));
        }, 2600);
      }),
      source.onOpponentDisconnected((data) => {
        if (!active()) return;
        const seat = data.userId ? get().players.findIndex((p) => p.id === data.userId) : -1;
        if (seat < 0) return;
        set((s) => ({ awaySeats: { ...s.awaySeats, [seat]: toPerfDeadline(data.graceDeadline) } }));
        if (!get().spectating) bridge.attention({ reason: ARCADE_ATTENTION_REASON.OpponentDisconnected });
      }),
      source.onOpponentReconnected((data) => {
        if (!active()) return;
        const seat = data?.userId ? get().players.findIndex((p) => p.id === data.userId) : -1;
        set((s) => {
          const awaySeats = { ...s.awaySeats };
          if (seat >= 0) delete awaySeats[seat];
          else Object.keys(awaySeats).forEach((k) => delete awaySeats[Number(k)]);
          return { awaySeats };
        });
        const turn = data?.turn;
        const deadline = data?.deadline;
        if (turn == null || deadline == null) return;
        const epoch = refs.replayEpoch;
        queueReplay(async () => {
          if (refs.replayEpoch !== epoch || get().phase !== 'table' || turn !== get().turn) return;
          set({ deadlineAt: toPerfDeadline(deadline) });
        });
      }),
      source.onError((data) => {
        if (!active()) return;
        if (data.code === GAME_ERROR_CODE.UserInfoFailed && get().phase === 'connecting') {
          set({ notice: 'Không tải được thông tin người chơi. Hãy thoát ra rồi mở lại trò chơi.' });
          return;
        }
        const pendingWatch = get().watchPendingId !== '';
        if (pendingWatch) set({ watchPendingId: '' });
        if (WATCH_FAILURE_CODES.has(data.code) && (get().spectating || (pendingWatch && get().phase === 'room'))) {
          leaveSpectating({ notice: watchFailureText(data.code) });
          return;
        }
        if (data.code === GAME_ERROR_CODE.ViewerChatOff) viewerChatRefused();
        if (pendingWatch && get().phase === 'lobby' && (WATCH_FAILURE_CODES.has(data.code) || data.code === GAME_ERROR_CODE.SpectateOwnMatch)) {
          dropRoomWatch();
        }
        set({ movePending: false });
        get().showToast(errorText(data.code));
      }),
    ];
  };

  const bindLobby = (session: GameSession<ServerState, ServerMove>): void => {
    refs.unsubs.push(
      session.onUserInfo((data) => {
        set({ user: data });
        if (get().phase === 'connecting') {
          set({ phase: 'lobby' });
          session.listRooms();
        }
      }),
      session.onRoomList((data) => {
        set({ rooms: data.rooms });
        followWatchedRoom();
      }),
      session.onRoomUpsert((data) => {
        set((s) => {
          const rooms = s.rooms.filter((room) => room.id !== data.room.id);
          return { rooms: [data.room, ...rooms] };
        });
        followWatchedRoom();
      }),
      session.onRoomRemoved((data) => {
        set((s) => ({ rooms: s.rooms.filter((room) => room.id !== data.roomId) }));
        if (data.roomId === get().watchingRoomId) watchedRoomGone();
      }),
      session.onRoomState((data) => {
        if (data.watcher) {
          if (data.roomId === get().watchingRoomId) set({ watchedRoom: data });
          return;
        }
        if (data.roomId === get().watchingRoomId) dropRoomWatch();
        if (get().phase !== 'table') closeOverlay();
        set({ room: data, phase: get().phase === 'table' ? 'table' : 'room' });
      }),
      session.onHistory((data) => {
        if (refs.historyTimer) clearTimeout(refs.historyTimer);
        refs.historyTimer = 0;
        const failed = Boolean(data.error?.trim());
        set({ history: { items: failed ? [] : (data.items ?? []), loading: false, error: failed ? RECORD_SERVER_ERROR_TEXT : null } });
      }),
      session.onLeaderboard((data) => {
        const board = get().leaderboard;
        if (data.period !== board.period) return;
        if (refs.leaderboardTimer) clearTimeout(refs.leaderboardTimer);
        refs.leaderboardTimer = 0;
        const failed = Boolean(data.error?.trim());
        set({
          leaderboard: {
            period: board.period,
            from: data.from,
            items: failed ? [] : (data.items ?? []),
            loading: false,
            error: failed ? RECORD_SERVER_ERROR_TEXT : null,
          },
        });
      }),
      session.onRoomSync((data) => {
        const s = get();
        if (s.phase === 'table' && !s.practice && !s.spectating && !s.result && s.matchId && !refs.handledMatchOvers.has(s.matchId)) {
          const backToRoom = Boolean(data.roomId) && s.room?.roomId === data.roomId;
          refs.replayEpoch += 1;
          set({
            phase: backToRoom ? 'room' : 'lobby',
            matchId: '',
            selected: [],
            movePending: false,
            animating: false,
            notice: 'Bạn mất kết nối quá lâu nên đã rời ván đấu.',
            ...(backToRoom ? {} : { room: null, roomChat: [] }),
          });
          session.listRooms();
          return;
        }
        if (!data.roomId && get().phase === 'room') {
          set({ phase: 'lobby', room: null, roomChat: [] });
          session.listRooms();
        }
      }),
      session.onRoomClosed((data) => {
        if (get().watchingRoomId && data.roomId === get().watchingRoomId) {
          watchedRoomGone();
          return;
        }
        if (get().practice) {
          if (get().room?.roomId === data.roomId) set({ room: null, roomChat: [] });
          return;
        }
        if (get().phase === 'table' && data.roomId === refs.matchRoomId) {
          if (data.reason !== 'guest_left') set({ notice: roomClosedText(data.reason) });
          return;
        }
        if (get().room?.roomId === data.roomId || get().phase === 'room') {
          const wasSelf = data.reason === 'guest_left';
          set({ phase: 'lobby', room: null, roomChat: [], ...(wasSelf ? {} : { notice: roomClosedText(data.reason) }) });
          session.listRooms();
        }
      }),
      session.onRoomKicked((data) => {
        if (get().room?.roomId !== data.roomId) return;
        if (get().practice) {
          set({ room: null, roomChat: [] });
          return;
        }
        set({ phase: 'lobby', room: null, roomChat: [], notice: 'Bạn đã bị mời khỏi bàn' });
        bridge.attention({ reason: ARCADE_ATTENTION_REASON.RoomKicked });
        session.listRooms();
      }),
      session.onSpectateJoined((data) => {
        const s = get();
        const expected = refs.watchRequest === data.matchId || (s.spectating && s.matchId === data.matchId);
        if (expected && !s.practice && (s.phase !== 'room' || s.watchingRoomId)) {
          startSpectate(data);
          return;
        }
        if (refs.watchRequest === data.matchId) refs.watchRequest = '';
        if (s.watchPendingId === data.matchId) set({ watchPendingId: '' });
        session.spectateLeave(data.matchId);
      }),
      session.onSpectators((data) => {
        const s = get();
        if (data.matchId !== s.matchId && data.matchId !== s.watchPendingId) return;
        const kick = s.viewerKick;
        const kickGone = kick != null && kick.matchId === data.matchId && !data.spectators.some((viewer) => viewer.id === kick.userId);
        set({ spectators: data, ...(kickGone ? { viewerKick: null } : {}) });
      }),
      session.onSpectateLeft((data) => {
        const s = get();
        if (!s.spectating || s.matchId !== data.matchId || data.reason === SPECTATE_LEFT_REASON.MatchOver) return;
        leaveSpectating(data.reason === SPECTATE_LEFT_REASON.Kicked ? { notice: WATCH_KICKED_TEXT } : undefined);
      }),
      ...bindMatch(session),
      session.onConnectionChange((connected) => {
        set({ selfDisconnected: !connected && get().phase === 'table' && !get().practice, offline: !connected });
        if (connected) refs.connectErrors = 0;
        if (!connected && get().watchPendingId) set({ watchPendingId: '' });
        if (connected && get().phase === 'connecting') session.listRooms();
        const s = get();
        if (connected && s.watchingRoomId) {
          session.roomWatch(s.watchingRoomId);
          if (s.phase === 'room') session.listRooms();
        }
        if (connected && s.spectating && s.matchId) {
          refs.watchRequest = s.matchId;
          session.spectateJoin(s.matchId);
        }
      }),
      session.onConnectionError((error) => {
        if (get().practice) return;
        if (error instanceof GameAuthenticationExpiredError || error instanceof GameAuthenticationRequiredError) {
          set({ notice: 'Phiên đăng nhập đã hết hạn. Hãy thoát ra rồi mở lại trò chơi.' });
          return;
        }
        refs.connectErrors += 1;
        if (refs.connectErrors === CONNECT_ERROR_NOTICE_AFTER) {
          set({ notice: 'Không thể kết nối máy chủ trò chơi. Hãy thử lại sau.' });
        }
      }),
    );
  };

  return {
    phase: 'connecting',
    user: null,
    practice: null,
    spectating: false,
    watchPendingId: '',
    watchingRoomId: '',
    watchedRoom: null,
    spectators: null,
    viewerChat: true,
    viewerKick: null,
    rooms: [],
    room: null,
    roomChat: [],
    matchId: '',
    roomOwnerId: '',
    you: 0,
    players: [],
    hand: [],
    selected: [],
    handCounts: [],
    table: null,
    lastPlaySeat: -1,
    passed: [],
    quit: [],
    finishOrder: [],
    cong: [],
    turn: 0,
    deadlineAt: 0,
    animating: false,
    movePending: false,
    require3s: false,
    openingLead: false,
    chopFx: 0,
    tableEvent: null,
    passFxSeat: -1,
    finishFx: null,
    congFx: null,
    revealHands: null,
    dealing: false,
    matchChat: [],
    chatOpen: false,
    chatUnread: 0,
    chatBubbles: [],
    reactions: [],
    awaySeats: {},
    selfDisconnected: false,
    offline: false,
    result: null,
    notice: null,
    toast: null,
    confirmExit: false,
    overlay: null,
    history: { items: [], loading: false, error: null },
    leaderboard: { period: 'day', from: 0, items: [], loading: false, error: null },
    voice: VOICE_IDLE,

    init() {
      refs.disposed = false;
      void joinGame<ServerState, ServerMove>(GAME_ID)
        .then((session) => {
          if (refs.disposed) {
            session.disconnect();
            return;
          }
          refs.session = session;
          bindLobby(session);
          attachVoice(session);
        })
        .catch(() => {
          set({ notice: 'Không thể đăng nhập vào trò chơi. Hãy mở lại từ ứng dụng Ola.' });
        });
    },

    dispose() {
      refs.disposed = true;
      clearRecordTimers();
      refs.unsubs.forEach((off) => off());
      refs.unsubs = [];
      refs.voice?.destroy();
      refs.voice = null;
      refs.practice?.disconnect();
      refs.practice = null;
      refs.session?.disconnect();
      refs.session = null;
    },

    startPractice(bots) {
      const user = get().user;
      if (!user || bots.length === 0) return;
      refs.practice?.disconnect();
      const practice = createPracticeSession({ user: { id: user.id, username: user.username, vipType: user.vipType }, bots });
      refs.practice = practice;
      bindMatch(practice);
      set({ practice: bots, roomOwnerId: '', room: null, roomChat: [] });
      practice.joinQueue();
    },
    refreshRooms() {
      refs.session?.listRooms();
    },
    createRoom(password, bet, voice, viewerChat) {
      refs.session?.createRoom(bet, password || undefined, ROOM_SEATS, undefined, voice === true, viewerChat === false ? false : undefined);
    },
    joinRoom(room, password) {
      refs.session?.joinRoom(room.id, password);
    },
    leaveRoom() {
      const roomId = get().room?.roomId;
      set({ phase: 'lobby', room: null, roomChat: [] });
      refs.session?.leaveRoom(roomId);
      refs.session?.listRooms();
    },
    setReady(ready) {
      const roomId = get().room?.roomId;
      if (roomId) refs.session?.setRoomReady(roomId, ready);
    },
    startRoom() {
      const roomId = get().room?.roomId;
      if (roomId) refs.session?.startRoom(roomId);
    },
    kickMember(userId) {
      const roomId = get().room?.roomId;
      if (roomId) refs.session?.kickRoomMember(roomId, userId);
    },
    setRoomSeats(maxPlayers) {
      const room = get().room;
      if (!room || room.ownerId !== get().user?.id) return;
      if (maxPlayers < MIN_ROOM_SEATS || maxPlayers > ROOM_SEATS || maxPlayers < room.members.length) return;
      refs.session?.setRoomSeats(room.roomId, maxPlayers);
    },
    watchRoom(room) {
      const s = get();
      if (!room.matchId || room.locked || s.phase !== 'lobby' || s.watchPendingId || !refs.session) return;
      refs.watchRequest = room.matchId;
      set({ watchPendingId: room.matchId, watchingRoomId: room.id, watchedRoom: null, roomChat: [] });
      refs.session.roomWatch(room.id);
      refs.session.spectateJoin(room.matchId);
    },
    stopWatching() {
      if (get().spectating || get().watchingRoomId) leaveSpectating();
    },
    joinWatchedRoom() {
      const s = get();
      if (s.phase !== 'room' || !s.watchingRoomId || !s.watchedRoom) return;
      refs.session?.joinRoom(s.watchingRoomId);
    },

    toggleCard(card) {
      set((s) => ({
        selected: s.selected.includes(card) ? s.selected.filter((c) => c !== card) : [...s.selected, card],
      }));
    },
    clearSelection() {
      set({ selected: [] });
    },
    suggestPlay() {
      const s = get();
      if (s.animating || s.movePending || s.turn !== s.you || s.result) return;
      const hints = hintPlays(s.hand, s.table ? detectCombo(s.table.cards) : null, s.require3s);
      if (hints.length === 0) return;
      const selected = [...s.selected].sort((a, b) => a - b).join(',');
      const current = hints.findIndex((play) => play.join(',') === selected);
      set({ selected: hints[(current + 1) % hints.length] });
    },
    toggleMic() {
      toggleVoiceMic(refs.voice, get().voice, get().showToast);
    },
    toggleSpeaker() {
      refs.voice?.setSpeaker(!get().voice.speakerOn);
    },
    togglePeerMuted(userId) {
      refs.voice?.setPeerMuted(userId, !get().voice.mutedIds.includes(userId));
    },
    selectedCombo() {
      const selected = get().selected;
      if (selected.length === 0) return null;
      return detectCombo(selected);
    },
    canPlaySelected() {
      const s = get();
      if (s.animating || s.movePending || s.turn !== s.you || s.result) return false;
      const combo = get().selectedCombo();
      if (!combo) return false;
      if (s.require3s && !s.selected.includes(0)) return false;
      const prev = s.table ? detectCombo(s.table.cards) : null;
      return canBeat(combo, prev ?? null);
    },
    playSelected() {
      const s = get();
      const session = matchSession();
      if (!get().canPlaySelected() || !session) return;
      set({ movePending: true, selected: [] });
      session.sendMove(s.matchId, { type: 'play', cards: [...s.selected] });
    },
    passTurn() {
      const s = get();
      const session = matchSession();
      if (s.animating || s.movePending || s.turn !== s.you || !s.table || !session) return;
      set({ movePending: true, selected: [] });
      session.sendMove(s.matchId, { type: 'pass' });
    },

    sendChat(text) {
      const trimmed = text.trim();
      const s = get();
      if (trimmed && s.matchId && (!s.spectating || s.viewerChat)) matchSession()?.sendChat(s.matchId, trimmed);
    },
    deleteChat(messageId) {
      const s = get();
      if (messageId && canModerateTable(s)) refs.session?.deleteChat(s.matchId, messageId);
    },
    requestViewerKick(userId, name) {
      const s = get();
      if (userId && canModerateTable(s)) set({ viewerKick: { matchId: s.matchId, userId, name } });
    },
    cancelViewerKick() {
      set({ viewerKick: null });
    },
    confirmViewerKick() {
      const s = get();
      const kick = s.viewerKick;
      set({ viewerKick: null });
      if (kick && kick.matchId === s.matchId && canModerateTable(s)) refs.session?.kickSpectator(kick.matchId, kick.userId);
    },
    sendRoomChatText(text) {
      const trimmed = text.trim();
      const s = get();
      const watched = s.watchedRoom && s.watchedRoom.viewerChat !== false ? s.watchingRoomId : null;
      const roomId = s.room?.roomId ?? watched;
      if (trimmed && roomId) refs.session?.sendRoomChat(roomId, trimmed);
    },
    sendReaction(type) {
      if (get().matchId && !get().spectating) matchSession()?.sendReaction(get().matchId, type as never);
    },
    setChatOpen(open) {
      set(open ? { chatOpen: true, chatUnread: 0 } : { chatOpen: false });
    },

    requestExit() {
      if (get().spectating) {
        leaveSpectating();
        return;
      }
      set({ confirmExit: true });
    },
    cancelExit() {
      set({ confirmExit: false });
    },
    confirmExitNow() {
      const s = get();
      set({ confirmExit: false });
      if (s.phase === 'table' && s.practice) {
        refs.practice?.forfeit(s.matchId);
        stopPractice();
        refs.replayEpoch += 1;
        set({ phase: 'lobby', matchId: '', result: null, room: null, selected: [], matchChat: [], chatOpen: false, chatUnread: 0, chatBubbles: [], ...matchEndFxReset });
        refs.session?.listRooms();
        return;
      }
      if (s.phase === 'table' && s.matchId && !s.result) {
        refs.leftMatchId = s.matchId;
        refs.session?.forfeit(s.matchId, true);
        refs.replayEpoch += 1;
        set({ phase: 'lobby', matchId: '', result: null, room: null, ...matchEndFxReset });
        refs.session?.listRooms();
        return;
      }
      bridge.exit();
    },

    closeResult(stayInRoom) {
      if (get().practice) {
        refs.replayEpoch += 1;
        set({ result: null, matchId: '', selected: [], chatOpen: false, chatUnread: 0, chatBubbles: [], ...matchEndFxReset });
        if (stayInRoom && refs.practice) {
          refs.practice.joinQueue();
          return;
        }
        stopPractice();
        set({ phase: 'lobby', matchChat: [] });
        refs.session?.listRooms();
        return;
      }
      const roomId = get().room?.roomId;
      refs.replayEpoch += 1;
      set({
        result: null,
        matchId: '',
        ...matchEndFxReset,
        phase: stayInRoom && roomId ? 'room' : 'lobby',
        selected: [],
        matchChat: [],
        chatOpen: false,
        chatUnread: 0,
        chatBubbles: [],
        ...(stayInRoom && roomId ? {} : { room: null, roomChat: [] }),
      });
      if (!stayInRoom && roomId) {
        refs.session?.leaveRoom(roomId);
      }
      refs.session?.listRooms();
    },

    dismissNotice() {
      set({ notice: null });
    },
    showToast(text) {
      window.clearTimeout(refs.toastTimer);
      set({ toast: text });
      refs.toastTimer = window.setTimeout(() => set({ toast: null }), 2600);
    },
    openHistory() {
      if (get().phase !== 'lobby') return;
      set({ overlay: 'history', history: { items: [], loading: false, error: null } });
      requestHistory();
    },
    retryHistory() {
      if (get().overlay === 'history') requestHistory();
    },
    openLeaderboard() {
      if (get().phase !== 'lobby') return;
      set({ overlay: 'leaderboard' });
      requestLeaderboard(get().leaderboard.period);
    },
    setLeaderboardPeriod(period) {
      if (get().overlay !== 'leaderboard') return;
      requestLeaderboard(period);
    },
    closeOverlay,
  };
});
