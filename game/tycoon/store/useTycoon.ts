import { flushSync } from 'react-dom';
import { create } from 'zustand';
import type { TyIconName } from '../components/TyIcon';
import { ARCADE_ATTENTION_REASON } from '@ola/shared/constants';
import { bridge, createVoiceClient, GAME_ERROR_CODE, joinGame, VOICE_IDLE, type VoiceClient, type VoiceState, type VoiceTarget, SPECTATE_LEFT_REASON, type ChatMessageData, type ErrorData, type GameReactionType, type GameSession, type MatchFoundData, type MatchOverData, type PlayerInfo, type RoomStateData, type StateData } from '../../src/sdk';
import { BOARD, cardById, GROUP_LABEL, tilesOfGroup } from '../logic/board';
import { BOARD_SIZE, FESTIVAL_MULTIPLIER, GAME_ID, JAIL_FINE, JAIL_MAX_TURNS, JAIL_TILE, LEVEL_NAMES, MAX_ROUNDS, TAX_RATE, type Group } from '../logic/constants';
import { housesRefund, worth } from '../logic/engine';
import { currentRent } from '../logic/rules-hint';
import type { BotLevel, Move, Step, TileState, TycoonView } from '../logic/types';
import { MAX_BOTS, botName, type BotSetupItem } from '../helpers/bot';
import { endStory, hasUnseenFinale, quitText, TIMEOUT_LIMIT } from '../helpers/endStory';
import { errorText, roomClosedText } from '../helpers/errorText';
import { formatMoney } from '../helpers/format';
import { botHistoryEntry, saveBotHistory } from '../helpers/history';
import { avatarIconUrl } from '../helpers/player';
import { shortName } from '../helpers/tiles';
import botAvatarUrl from '../assets/lobby/ill-bot.webp';
import { houseArt } from '../components/art';
import { GUEST_PROFILE, type LobbyProfile } from '../helpers/profile';
import { createPracticeSession, type PracticeSession } from '../practice';
import { playSound, setSoundEnabled } from '../audio';
import { bindVoiceClient, toggleVoiceMic } from '../../src/ui/voice';
import * as fx from '../fx/boardFx';
import { hold, setTempo, sleep } from '../fx/runtime';

type TycoonSession = GameSession<TycoonView, Move>;

export type BoardMode = 'idle' | 'playing';
export type Sheet = { kind: 'tile'; idx: number } | { kind: 'assets'; seat: number } | { kind: 'log' } | { kind: 'chat' } | { kind: 'viewers' } | null;

export interface SeatInfo {
  id: string;
  name: string;
  avatar: string;
  bot: boolean;
  level?: BotLevel;
}

export interface DiceFx {
  values: [number, number];
  rolling: boolean;
  double: boolean;
  showTotal: boolean;
  stuck: boolean;
  seat: number;
  seq: number;
}

export interface FeedLine {
  seq: number;
  text: string;
  tone: LogLine['tone'];
  seat: number;
  money?: number;
}

export interface CardFx {
  deck: 'chance' | 'chest';
  id: string;
  seq: number;
}

export interface MoneyFloat {
  seat: number;
  amount: number;
  seq: number;
}

export interface ReactionFloat {
  seq: number;
  seat: number;
  type: GameReactionType;
}

export type LogKind = 'round' | 'dice' | 'pay' | 'buy' | 'takeover' | 'build' | 'sell' | 'card' | 'jail' | 'festival' | 'travel' | 'debt' | 'bankrupt' | 'group' | 'info';

export interface LogLine {
  seq: number;
  text: string;
  tone: 'up' | 'down' | 'neutral';
  kind?: LogKind;
  seat?: number;
  who?: string;
  money?: number;
  level?: number;
  round?: number;
}

interface LogExtra {
  feed?: string;
  kind?: LogKind;
  seat?: number;
  money?: number;
  level?: number;
}

export function logLineText(line: LogLine): string {
  return line.money ? `${line.text} · ${line.money > 0 ? '+' : '−'}${formatMoney(Math.abs(line.money))}` : line.text;
}

export interface RankRow {
  seat: number;
  place: number;
  name: string;
  worth: number;
  bankrupt: boolean;
  quit: boolean;
  kenDelta?: number;
}

type MatchEntry = Pick<MatchFoundData<TycoonView>, 'matchId' | 'state' | 'deadline' | 'you' | 'resumed' | 'bet' | 'roomOwnerId'>;

export interface MatchResultState {
  matchId: string;
  rows: RankRow[];
  myPlace: number;
  reasonText: string;
  detail?: string;
  winTiles?: number[];
  eliminated?: boolean;
  kenDelta?: number;
  exp?: number;
  spectator?: boolean;
  aborted?: boolean;
}

export type OnlineStatus = 'connecting' | 'ready' | 'offline';

export type NoticeKind = 'confirm' | 'notice';
export type NoticeTone = 'default' | 'danger' | 'info' | 'success' | 'warning' | 'error';

export interface NoticeState {
  kind: NoticeKind;
  tone?: NoticeTone;
  kicker?: string;
  title: string;
  body: string;
  hint?: string;
  icon?: TyIconName;
  okLabel: string;
  cancelLabel?: string;
  dismissible?: boolean;
  onOk?: () => void | Promise<void>;
  onCancel?: () => void;
}

interface TycoonState {
  profile: LobbyProfile | null;
  online: OnlineStatus;
  room: RoomStateData | null;
  roomChat: ChatMessageData[];
  matchChat: ChatMessageData[];
  chatUnread: boolean;
  reactionFx: ReactionFloat | null;
  reactionReadyAt: number;
  awaySeats: Record<number, number>;
  selfDisconnected: boolean;
  spectating: boolean;
  spectators: number;
  viewerList: PlayerInfo[];
  matchOwnerId: string;
  viewerChat: boolean;
  soundOn: boolean;
  speed: 1 | 2;
  rulesOpen: boolean;
  setupOpen: boolean;
  roomsOpen: boolean;
  leaderboardOpen: boolean;
  historyOpen: boolean;
  lobbyFocus: string | null;
  lastBots: BotSetupItem[];

  boardMode: BoardMode;
  players: SeatInfo[];
  you: number;
  view: TycoonView | null;
  matchId: string;
  practice: boolean;
  positions: number[];
  cash: number[];
  tiles: TileState[];
  myTurn: boolean;
  deadline: number;
  timerLeftMs: number;
  turnExpired: boolean;
  actedTurn: string;
  movePending: boolean;
  replaying: boolean;
  matchSeq: number;
  startedAt: number;
  log: LogLine[];

  feed: FeedLine | null;
  diceFx: DiceFx;
  cardFx: CardFx | null;
  moneyFloats: MoneyFloat[];
  matchBet: number;
  betFloat: number;
  barsOn: boolean;
  sheet: Sheet;

  result: MatchResultState | null;
  reviewing: boolean;
  winFx: { seat: number; tiles: number[] } | null;
  toast: string | null;
  notice: NoticeState | null;
  noticeId: number;
  noticeQueue: NoticeState[];

  init(): void;
  dispose(): void;
  voice: VoiceState;
  toggleMic(): void;
  toggleSpeaker(): void;
  togglePeerMuted(userId: string): void;
  watchMatch(matchId: string, voice?: boolean): boolean;
  connect(): void;
  retryOnline(): void;
  session(): TycoonSession | null;
  leaveRoom(): void;
  setReady(ready: boolean): void;
  startRoom(): void;
  kickMember(userId: string): void;
  sendRoomChat(text: string): void;
  sendMatchChat(text: string): void;
  deleteMatchChat(messageId: string): void;
  kickViewer(userId: string, name: string): void;
  sendReaction(type: GameReactionType): void;
  toggleSound(): void;
  setSpeed(speed: 1 | 2): void;
  skipReplay(): void;
  exitGame(): void;
  setRulesOpen(open: boolean): void;
  setSetupOpen(open: boolean): void;
  setRoomsOpen(open: boolean): void;
  setLeaderboardOpen(open: boolean): void;
  setHistoryOpen(open: boolean): void;
  clearLobbyFocus(): void;
  startGame(bots: BotSetupItem[]): void;

  sendMove(move: Move): void;
  sendMoves(moves: Move[]): void;
  openSheet(sheet: Sheet): void;
  closeSheet(): void;
  forfeitMatch(): void;
  exitMatch(): void;

  closeResult(): void;
  setReviewing(on: boolean): void;
  playAgain(): void;

  showToast(text: string): void;
  announce(text: string, tone: LogLine['tone']): void;
  warnWin(text: string, feed: string, seat: number): void;
  clearToast(): void;
  showNotice(notice: NoticeState): void;
  closeNotice(notice: NoticeState): void;
}

export function turnKey(matchId: string, view: TycoonView | null): string {
  return view ? `${matchId}:${view.round}:${view.turn}` : '';
}

const SOUND_KEY = 'ola:tycoon:sound';
const SPEED_KEY = 'ola:tycoon:speed';
const SKIP_TEMPO = 8;
const CATCHUP_TEMPO = 4;
const TOAST_MS = 2400;
const BET_FLOAT_MS = 1800;
const RESULT_REVEAL_MS = 3000;
const WIN_REVEAL_MS = 3800;
const BANNER_SWEEP_MS = 500;
const SPECTATE_ENDED_TEXT = 'Đã thôi xem ván';
const SCREEN_IN_MS = 260;
const REACTION_COOLDOWN_MS = 1500;
const STEP_MS = { stuck: 600, land: 180, debt: 320, round: 240 };
const SILENT_PAY_REASONS = new Set(['buy', 'takeover', 'build', 'sell', 'fine']);

function emptyDice(): DiceFx {
  return { values: [1, 1], rolling: false, double: false, showTotal: false, stuck: false, seat: 0, seq: 0 };
}

function readSound(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== '0';
  } catch {
    return true;
  }
}

function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    return;
  }
}

function writeSound(on: boolean): void {
  writePref(SOUND_KEY, on ? '1' : '0');
}

function barsFor(state: TycoonView): boolean {
  return state.players.some((p) => p.inJail && !p.bankrupt);
}

function reasonLabel(reason: string | undefined, amount: number, tile?: number): string {
  const name = tile != null ? BOARD[tile]?.name : '';
  switch (reason) {
    case 'rent':
      return `tiền thuê ${name || ''}`.trim();
    case 'tax':
      return `thuế ${TAX_RATE * 100}% tài sản`;
    case 'card':
      return 'theo thẻ';
    case 'fine':
      return 'tiền phạt ra tù';
    case 'repair':
      return 'tiền sửa chữa';
    case 'birthday':
      return 'mừng sinh nhật';
    case 'buy':
      return `mua ${name}`;
    case 'build':
      return `nâng cấp ${name}`;
    case 'sell':
      return `hạ cấp ${name}`;
    case 'salary':
      return 'qua Xuất phát';
    case 'takeover':
      return `mua lại ${name}`;
    default:
      return formatMoney(amount);
  }
}

interface LevelChange {
  from: number;
  to: number;
  amount: number;
}

interface BatchLevel {
  from: number;
  amount: number;
}

function levelKey(kind: string, tile: number): string {
  return `${kind}:${tile}`;
}

function levelName(level: number): string {
  return LEVEL_NAMES[Math.min(Math.max(level, 0), LEVEL_NAMES.length - 1)];
}

export const useTycoon = create<TycoonState>((set, get) => {
  const refs = {
    practice: null as PracticeSession | null,
    session: null as TycoonSession | null,
    sessionUnsubs: [] as Array<() => void>,
    connecting: false,
    disposed: false,
    leftMatchId: '',
    handledMatches: [] as string[],
    matchUnsubs: [] as Array<() => void>,
    incoming: null as TycoonView | null,
    queuedStates: 0,
    pendingMoves: [] as Move[],
    batchLevels: new Map<string, BatchLevel>(),
    takeoverPaid: 0,
    replayChain: Promise.resolve(),
    replayEpoch: 0,
    timer: 0 as ReturnType<typeof setInterval> | 0,
    toastTimer: 0 as ReturnType<typeof setTimeout> | 0,
    transientTimers: new Set<ReturnType<typeof setTimeout>>(),
    seq: 0,
    lastTick: -1,
    timedOut: false,
    feedSeat: -1,
    revealing: false,
    forfeitedMatchId: '',
    bankruptText: '',
    timeouts: 0,
    reactionAt: 0,
    voice: null as VoiceClient | null,
    matchRoomId: '',
    matchRoomVoice: false,
    matchResumed: false,
    watchVoice: false,
  };

  const voiceTarget = (s: TycoonState): VoiceTarget | null => {
    if (s.practice) return null;
    if (s.boardMode === 'playing' && s.spectating) {
      return s.matchId && !s.result && refs.watchVoice ? { matchId: s.matchId, speak: false } : null;
    }
    if (s.boardMode !== 'playing' || s.result) return s.room?.voice ? { roomId: s.room.roomId, speak: true } : null;
    if (!s.matchId) return null;
    if (!refs.matchRoomId) return refs.matchResumed ? { matchId: s.matchId, speak: true } : null;
    return refs.matchRoomVoice ? { roomId: refs.matchRoomId, matchId: s.matchId, speak: true } : null;
  };

  const attachVoice = (session: TycoonSession): void => {
    refs.voice?.destroy();
    const client = createVoiceClient(session);
    refs.voice = client;
    refs.sessionUnsubs.push(
      bindVoiceClient(client, {
        target: () => voiceTarget(get()),
        current: () => get().voice,
        apply: (state) => set({ voice: state }),
        notify: (text) => get().showToast(text),
        watch: (listener) => useTycoon.subscribe(listener),
      }),
    );
  };

  const matchSession = (): TycoonSession | null => refs.practice ?? refs.session;

  const matchEnded = (): boolean => Boolean(get().matchId) && refs.handledMatches.includes(`over:${get().matchId}`);

  const selfUserId = (): string | undefined => (get().spectating ? get().profile?.id : get().players[get().you]?.id);

  const iQuit = (): boolean => {
    const me = get().view?.players[get().you];
    return Boolean(me && (me.quit || me.bankrupt)) && !get().spectating;
  };

  const markMatch = (id: string): boolean => {
    if (refs.handledMatches.includes(id)) return false;
    refs.handledMatches = [...refs.handledMatches.slice(-63), id];
    return true;
  };

  const nextSeq = () => ++refs.seq;

  const stopTimer = () => {
    if (refs.timer) clearInterval(refs.timer);
    refs.timer = 0;
  };

  const scheduleTransient = (handler: () => void, delay: number) => {
    const timer = setTimeout(() => {
      refs.transientTimers.delete(timer);
      handler();
    }, delay);
    refs.transientTimers.add(timer);
  };

  const clearTransientTimers = () => {
    refs.transientTimers.forEach((timer) => clearTimeout(timer));
    refs.transientTimers.clear();
  };

  const queueReplay = (fn: () => Promise<void>): void => {
    refs.replayChain = refs.replayChain.then(fn).catch(() => undefined);
  };

  const seatName = (seat: number): string => {
    if (seat < 0) return 'Ngân hàng';
    if (seat === get().you) return 'Bạn';
    return get().players[seat]?.name ?? '?';
  };

  const pushLog = (text: string, tone: LogLine['tone'] = 'neutral', extra: LogExtra = {}) => {
    const seq = nextSeq();
    const { feed, seat, ...rest } = extra;
    const line: LogLine = { seq, text, tone, ...rest, round: get().view?.round };
    if (seat != null && seat >= 0) {
      line.seat = seat;
      line.who = seatName(seat);
    }
    set((state) => ({ log: [...state.log.slice(-79), line], feed: { seq, text: feed ?? text, tone, seat: line.kind === 'info' && line.seat != null ? line.seat : refs.feedSeat, money: line.money } }));
  };

  const floatMoney = (seat: number, amount: number) => {
    if (seat < 0 || amount === 0) return;
    const float: MoneyFloat = { seat, amount, seq: nextSeq() };
    set((state) => ({ moneyFloats: [...state.moneyFloats.slice(-5), float] }));
    scheduleTransient(() => {
      set((state) => ({ moneyFloats: state.moneyFloats.filter((item) => item.seq !== float.seq) }));
    }, 1600);
  };

  const startTimer = () => {
    stopTimer();
    refs.timer = setInterval(() => {
      const { deadline, boardMode, myTurn, replaying, result } = get();
      if (boardMode !== 'playing' || !deadline || result) return;
      const left = Math.max(0, deadline - Date.now());
      set({ timerLeftMs: left });
      const seconds = Math.ceil(left / 1000);
      if (myTurn && !replaying && seconds <= 10 && seconds > 0 && seconds !== refs.lastTick) {
        refs.lastTick = seconds;
        playSound('tick');
      }
      if (left === 0 && myTurn && !replaying && !refs.timedOut) {
        refs.timedOut = true;
        refs.pendingMoves = [];
        set({ turnExpired: true });
        get().showToast('Hết giờ — hệ thống đã làm thay bạn');
      }
    }, 250);
  };

  const announceTurn = (state: TycoonView, deadline: number, attention: boolean) => {
    const myTurn = state.turn === get().you && !state.finished;
    refs.timedOut = false;
    refs.lastTick = -1;
    const left = deadline > 0 ? Math.max(0, deadline - Date.now()) : 0;
    set({ deadline: myTurn ? deadline : 0, timerLeftMs: myTurn ? left : 0, turnExpired: false });
    bridge.turnChanged({ yourTurn: myTurn, deadline });
    if (attention && myTurn) bridge.attention({ reason: ARCADE_ATTENTION_REASON.YourTurn });
  };

  const snapState = (state: TycoonView) => {
    const myTurn = state.turn === get().you && !state.finished;
    flushSync(() =>
      set({
        view: state,
        positions: state.players.map((p) => p.pos),
        cash: state.players.map((p) => p.cash),
        tiles: state.tiles,
        movePending: false,
        replaying: true,
        myTurn,
        barsOn: barsFor(state),
        cardFx: state.phase === 'card' && state.card ? get().cardFx ?? { deck: state.card.deck, id: state.card.id, seq: nextSeq() } : null,
        diceFx: { ...get().diceFx, rolling: false, showTotal: false },
        deadline: 0,
        timerLeftMs: 0,
        turnExpired: false,
      }),
    );
  };

  const turnTip = (state: TycoonView): string => {
    if (state.phase === 'jail') return 'Bạn đang ở tù, chọn cách ra';
    if (state.phase === 'travel') return 'Chọn ô để đi tới';
    return 'Gieo xúc xắc để đi';
  };

  const playTurnBanner = (state: TycoonView): Promise<void> => {
    const { you, players } = get();
    if (state.turn !== you) {
      fx.markTurn(state.turn);
      return Promise.resolve();
    }
    return fx.showTurnBanner({ seat: state.turn, mine: state.turn === you, name: seatName(state.turn), avatar: players[state.turn]?.avatar, tip: turnTip(state) });
  };

  const commitPosition = (seat: number, pos: number) => {
    flushSync(() =>
      set((state) => {
        const positions = [...state.positions];
        positions[seat] = pos;
        return { positions };
      }),
    );
  };

  const commitTiles = (update: (tiles: TileState[]) => TileState[]) => {
    flushSync(() => set((state) => ({ tiles: update(state.tiles) })));
  };

  const addCash = (seat: number, amount: number) => {
    if (seat < 0) return;
    set((state) => {
      const cash = [...state.cash];
      if (cash[seat] != null) cash[seat] += amount;
      return { cash };
    });
    floatMoney(seat, amount);
  };

  const withOwner = (tile: number, owner: number) => (tiles: TileState[]) => tiles.map((item, idx) => (idx === tile ? { ...item, owner } : item));

  const completedGroup = (tile: number, by: number): Group | undefined => {
    const group = BOARD[tile].kind === 'street' ? BOARD[tile].group : undefined;
    if (!group) return undefined;
    return tilesOfGroup(group).every((idx) => idx === tile || get().tiles[idx]?.owner === by) ? group : undefined;
  };

  const groupNote = (group: Group | undefined) => (group ? `, gom trọn ${GROUP_LABEL[group]}` : '');

  const stampTile = (tile: number, by: number, group: Group | undefined): Promise<void> =>
    fx.stampDeed(tile, by, () => commitTiles(withOwner(tile, by)), group ? tilesOfGroup(group) : null);

  const quitReport = (): NoticeState => ({
    kind: 'notice',
    tone: 'danger',
    icon: 'warning',
    kicker: 'Bạn bị loại',
    title: quitText(refs.forfeitedMatchId === get().matchId),
    body: 'Đất của bạn trở về ngân hàng. Bạn có thể xem tiếp ván hoặc về sảnh.',
    okLabel: 'Xem tiếp',
  });

  const bankruptReport = (creditor: number, amount?: number): NoticeState => {
    const { view, tiles, cash, positions, you } = get();
    const pos = (((positions[you] ?? 0) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
    const owed =
      amount ??
      (view?.debt?.by === you
        ? view.debt.amount
        : creditor >= 0 && view && BOARD[pos].kind === 'street' && tiles[pos]?.owner === creditor
          ? currentRent({ ...view, tiles }, pos)
          : null);
    const money = cash[you] ?? 0;
    const houses = tiles.reduce((sum, t, idx) => (t.owner === you ? sum + housesRefund(idx, t.houses) : sum), 0);
    const to = creditor >= 0 ? seatName(creditor) : 'ngân hàng';
    return {
      kind: 'notice',
      tone: 'danger',
      icon: 'warning',
      kicker: 'Bạn bị loại',
      title: 'Bạn phá sản',
      body: `${owed != null ? `Phải trả ${to} ${formatMoney(owed)}` : `Không đủ trả cho ${to}`}, nhưng tiền mặt ${formatMoney(money)} + bán hết nhà ${formatMoney(houses)} chỉ được ${formatMoney(money + houses)}.`,
      hint: 'Đất của bạn chuyển cho người nhận nợ. Bạn có thể xem tiếp ván hoặc về sảnh.',
      okLabel: 'Xem tiếp',
    };
  };

  const replayStep = async (step: Step, epoch: number, levelChange?: LevelChange, jailLeft?: number): Promise<void> => {
    const alive = () => refs.replayEpoch === epoch;
    const you = get().you;
    switch (step.kind) {
      case 'roll': {
        const values = step.dice ?? [1, 1];
        const double = Boolean(step.double);
        const rolled = `${seatName(step.by)} gieo ${values[0]} + ${values[1]}${double ? ' (đôi!)' : ''}`;
        const { matchId } = get();
        flushSync(() => set({ diceFx: { values, rolling: true, double, showTotal: false, stuck: jailLeft != null, seat: step.by, seq: nextSeq() } }));
        await fx.rollDice(values);
        if (get().matchId !== matchId) return;
        if (jailLeft != null) pushLog(`${rolled}, chưa ra tù · còn ${jailLeft} lượt`, step.by === you ? 'down' : 'neutral', { kind: 'jail', seat: step.by, feed: `${seatName(step.by)} chưa ra tù · còn ${jailLeft} lượt` });
        else pushLog(rolled, 'neutral', { kind: 'dice', seat: step.by });
        if (!alive()) return;
        flushSync(() => set((state) => ({ diceFx: { ...state.diceFx, rolling: false, showTotal: true } })));
        await fx.revealDiceTotal(double);
        if (jailLeft != null) await hold(STEP_MS.stuck);
        return;
      }
      case 'move': {
        const from = step.from ?? 0;
        const to = step.to ?? from;
        const { positions, view } = get();
        await fx.walkPawn({
          seat: step.by,
          from,
          count: (to - from + BOARD_SIZE) % BOARD_SIZE,
          positions,
          bankrupt: view?.players.map((p) => p.bankrupt) ?? [],
          turn: view?.turn ?? -1,
          commit: () => commitPosition(step.by, to),
          alive,
        });
        return;
      }
      case 'teleport': {
        const to = step.to ?? get().positions[step.by];
        const from = step.from ?? get().positions[step.by];
        const toJail = to === JAIL_TILE && from !== JAIL_TILE && step.how !== 'travel';
        const ahead = (to - from + BOARD_SIZE) % BOARD_SIZE;
        const back = toJail && BOARD_SIZE - ahead < ahead;
        if (toJail) fx.policeWhistle(step.by);
        const { positions, view } = get();
        await fx.walkPawn({
          seat: step.by,
          from,
          count: back ? BOARD_SIZE - ahead : ahead,
          dir: back ? -1 : 1,
          positions,
          bankrupt: view?.players.map((p) => p.bankrupt) ?? [],
          turn: view?.turn ?? -1,
          commit: () => commitPosition(step.by, to),
          alive,
        });
        return;
      }
      case 'land': {
        const tile = step.tile ?? 0;
        fx.landOnTile(tile, step.by, get().tiles[tile]?.owner ?? -1);
        await sleep(STEP_MS.land);
        return;
      }
      case 'pay': {
        const amount = step.amount ?? 0;
        const from = step.by;
        const to = step.target ?? -1;
        const payerPos = step.reason === 'rent' && from >= 0 ? get().positions[from] : undefined;
        const rentTile = payerPos != null ? ((payerPos % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE : undefined;
        const label = reasonLabel(step.reason, amount, step.tile ?? rentTile);
        if (step.reason === 'takeover') refs.takeoverPaid = amount;
        if (SILENT_PAY_REASONS.has(step.reason ?? '')) {
          // Bước mua/nâng ngay sau đã tự ghi diễn biến, không ghi trùng.
        } else if (from >= 0 && to >= 0) pushLog(`${seatName(from)} trả ${seatName(to)} ${label}`, from === you ? 'down' : to === you ? 'up' : 'neutral', { kind: 'pay', seat: from, money: -amount });
        else if (from >= 0) pushLog(`${seatName(from)} trả ${label}`, from === you ? 'down' : 'neutral', { kind: 'pay', seat: from, money: -amount });
        else if (to >= 0) pushLog(step.reason === 'salary' ? `${seatName(to)} qua Xuất phát` : `${seatName(to)} nhận tiền ${label}`, to === you ? 'up' : 'neutral', { kind: 'pay', seat: to, money: amount });
        if (rentTile != null) fx.tileCallout(rentTile, to, `${seatName(from)} trả thuê`, `${shortName(rentTile)} · ${formatMoney(amount)}`, from === you ? 'down' : to === you ? 'up' : 'neutral');
        await fx.payMoney({ from, to, amount, reason: step.reason, tile: step.tile, debit: () => addCash(from, -amount), credit: () => addCash(to, amount), alive });
        return;
      }
      case 'buy': {
        const tile = step.tile ?? -1;
        if (tile < 0) return;
        const group = completedGroup(tile, step.by);
        pushLog(`${seatName(step.by)} mua ${BOARD[tile].name}${groupNote(group)}`, step.by === you ? 'up' : 'neutral', { kind: group ? 'group' : 'buy', seat: step.by, money: -(BOARD[tile].price ?? 0) });
        await stampTile(tile, step.by, group);
        return;
      }
      case 'takeover': {
        const tile = step.tile ?? -1;
        if (tile < 0) return;
        const houses = step.houses ?? 0;
        const group = completedGroup(tile, step.by);
        pushLog(`${seatName(step.by)} mua lại ${BOARD[tile].name} của ${seatName(step.target ?? -1)}${groupNote(group)}`, step.by === you ? 'up' : step.target === you ? 'down' : 'neutral', { kind: 'takeover', seat: step.by, level: houses, money: -refs.takeoverPaid });
        fx.tileCallout(tile, step.by, step.target === you ? `${seatName(step.by)} mua lại ô của bạn` : `${seatName(step.by)} mua lại`, `${shortName(tile)} · ${formatMoney(refs.takeoverPaid)}`, step.target === you ? 'down' : step.by === you ? 'up' : 'neutral', houseArt(houses));
        await stampTile(tile, step.by, group);
        return;
      }
      case 'card': {
        if (!step.deck || !step.card) return;
        const { deck, card } = step;
        pushLog(`${seatName(step.by)} rút ${deck === 'chance' ? 'Cơ hội' : 'Khí vận'}: ${cardById(card)?.text ?? ''}`, 'neutral', { kind: 'card', seat: step.by });
        await fx.shakeDeck(deck);
        if (!alive()) return;
        flushSync(() => set({ cardFx: { deck, id: card, seq: nextSeq() } }));
        await fx.flyCardIn(deck);
        return;
      }
      case 'jail-in': {
        const alreadyClosed = get().barsOn;
        commitPosition(step.by, JAIL_TILE);
        flushSync(() => set({ barsOn: true }));
        pushLog(`${seatName(step.by)} vào tù ${step.how === 'dice3' ? 'vì gieo đôi 3 lần' : 'vì rút thẻ'} · tối đa ${JAIL_MAX_TURNS} lượt`, step.by === you ? 'down' : 'neutral', { kind: 'jail', seat: step.by, feed: `${seatName(step.by)} vào tù · tối đa ${JAIL_MAX_TURNS} lượt` });
        await fx.jailDoorClose(alreadyClosed);
        return;
      }
      case 'jail-out': {
        const paid = step.how === 'pay' || step.how === 'forced';
        const how = step.how === 'double' ? 'ra tù nhờ gieo đôi' : step.how === 'card' ? 'dùng thẻ ra tù' : step.how === 'forced' ? `hết ${JAIL_MAX_TURNS} lượt, nộp phạt ra tù` : 'nộp phạt ra tù';
        pushLog(`${seatName(step.by)} ${how}`, step.by === you && !paid ? 'up' : 'neutral', { kind: 'jail', seat: step.by, ...(paid ? { money: -JAIL_FINE } : {}) });
        const stillJailed = get().view?.players.some((p, seat) => seat !== step.by && p.inJail && !p.bankrupt) ?? false;
        await fx.jailDoorOpen(stillJailed);
        if (!alive()) return;
        set({ barsOn: stillJailed });
        return;
      }
      case 'build': {
        const tile = step.tile ?? -1;
        if (tile < 0) return;
        const houses = step.houses ?? 0;
        if (levelChange) {
          const line = `${seatName(step.by)} nâng ${BOARD[tile].name} lên ${levelName(levelChange.to)}`;
          pushLog(line, step.by === you ? 'down' : 'neutral', { feed: `${seatName(step.by)} nâng cấp ${BOARD[tile].name}`, kind: 'build', seat: step.by, money: -levelChange.amount, level: levelChange.to });
        }
        commitTiles((tiles) => tiles.map((item, idx) => (idx === tile ? { ...item, houses } : item)));
        await fx.buildHouse(tile, houses, step.by, levelChange ? { who: seatName(step.by), action: 'nâng cấp', place: BOARD[tile].name, money: `−${formatMoney(levelChange.amount)}`, from: levelChange.from, to: levelChange.to, label: levelName(levelChange.to) } : undefined);
        return;
      }
      case 'sell': {
        const tile = step.tile ?? -1;
        if (tile < 0) return;
        const houses = step.houses ?? 0;
        if (levelChange) {
          const line = `${seatName(step.by)} bán ${BOARD[tile].name} xuống ${levelName(levelChange.to)}`;
          pushLog(line, step.by === you ? 'up' : 'neutral', { feed: `${seatName(step.by)} bán nhà ở ${BOARD[tile].name}`, kind: 'sell', seat: step.by, money: levelChange.amount, level: levelChange.to });
        }
        await fx.sellHouse(tile, step.by, levelChange ? { who: seatName(step.by), action: 'bán nhà', place: BOARD[tile].name, money: `+${formatMoney(levelChange.amount)}`, from: levelChange.from, to: levelChange.to, label: levelName(levelChange.to) } : undefined);
        if (!alive()) return;
        commitTiles((tiles) => tiles.map((item, idx) => (idx === tile ? { ...item, houses } : item)));
        return;
      }
      case 'festival': {
        const tile = step.tile ?? -1;
        if (tile < 0) return;
        flushSync(() => set((state) => (state.view ? { view: { ...state.view, festival: tile } } : {})));
        pushLog(`${seatName(step.by)} tổ chức Lễ hội ở ${BOARD[tile].name} — thuê ×${FESTIVAL_MULTIPLIER}`, step.by === you ? 'up' : 'neutral', { kind: 'festival', seat: step.by });
        await fx.celebrateFestival(tile);
        return;
      }
      case 'travel': {
        pushLog(`${seatName(step.by)} được đi Du lịch`, step.by === you ? 'up' : 'neutral', { kind: 'travel', seat: step.by });
        await fx.travelWiggle();
        return;
      }
      case 'debt': {
        pushLog(`${seatName(step.by)} nợ ${seatName(step.creditor ?? -1)} ${formatMoney(step.amount ?? 0)}`, step.by === you ? 'down' : 'neutral', { kind: 'debt', seat: step.by });
        fx.debtAlarm(step.by);
        await sleep(STEP_MS.debt);
        return;
      }
      case 'bankrupt': {
        const lost = step.tiles ?? [];
        const quit = Boolean(refs.incoming?.players[step.by]?.quit);
        const report = step.by !== you ? null : quit ? quitReport() : bankruptReport(step.creditor ?? -1, step.amount);
        if (report && !quit) refs.bankruptText = report.body;
        const out = quit ? 'rời ván' : 'phá sản';
        pushLog(`${seatName(step.by)} ${out}`, step.by === you ? 'down' : 'neutral', { kind: 'bankrupt', seat: step.by });
        await fx.bankruptSeat(step.by, `${seatName(step.by)} ${out}`, lost);
        if (!alive()) return;
        if (report && !refs.incoming?.finished) get().showNotice(report);
        flushSync(() =>
          set((state) => {
            const cash = [...state.cash];
            cash[step.by] = 0;
            return {
              cash,
              tiles: state.tiles.map((t, idx) => (lost.includes(idx) ? { owner: step.creditor != null && step.creditor >= 0 ? step.creditor : -1, houses: 0 } : t)),
            };
          }),
        );
        return;
      }
      case 'round': {
        const round = step.round ?? 0;
        set((state) => ({
          log: [...state.log.slice(-79), round > MAX_ROUNDS ? { seq: nextSeq(), text: 'Hết vòng cuối', tone: 'neutral', kind: 'info' } : { seq: nextSeq(), text: `Vòng ${round}/${MAX_ROUNDS} bắt đầu`, tone: 'neutral', kind: 'round', round }],
          view: state.view ? { ...state.view, round } : state.view,
        }));
        fx.flipRound(round === MAX_ROUNDS);
        await sleep(STEP_MS.round);
        return;
      }
      default:
        return;
    }
  };

  const replaySteps = async (steps: Step[], epoch: number, batchContinues: boolean): Promise<void> => {
    flushSync(() => set({ replaying: true }));
    const levelChanges = new Map<number, LevelChange>();
    const batch = new Map<string, BatchLevel>([...refs.batchLevels].map(([key, entry]) => [key, { ...entry }]));
    const lastChange = new Map<string, number>();
    steps.forEach((step, i) => {
      if ((step.kind !== 'build' && step.kind !== 'sell') || step.tile == null) return;
      const key = levelKey(step.kind, step.tile);
      const to = step.houses ?? 0;
      if (!batch.has(key)) batch.set(key, { from: step.kind === 'build' ? to - 1 : to + 1, amount: 0 });
      lastChange.set(key, i);
    });
    steps.forEach((step) => {
      if (step.kind !== 'pay' || (step.reason !== 'build' && step.reason !== 'sell') || step.tile == null) return;
      const entry = batch.get(levelKey(step.reason, step.tile));
      if (entry) entry.amount += step.amount ?? 0;
    });
    if (batchContinues) refs.batchLevels = batch;
    else {
      refs.batchLevels = new Map();
      lastChange.forEach((i, key) => {
        const entry = batch.get(key);
        if (entry) levelChanges.set(i, { from: entry.from, to: steps[i].houses ?? 0, amount: entry.amount });
      });
    }
    const jailMiss = new Map<number, number>();
    const finalPlayers = refs.incoming?.players ?? get().view?.players;
    steps.forEach((step, i) => {
      if (step.kind !== 'roll' || step.by < 0) return;
      const after = finalPlayers?.[step.by];
      if (!after?.inJail) return;
      if (steps.slice(i + 1).some((next) => next.by === step.by && (next.kind === 'jail-in' || next.kind === 'jail-out'))) return;
      jailMiss.set(i, Math.max(0, JAIL_MAX_TURNS - after.jailTurns));
    });
    for (const [i, step] of steps.entries()) {
      if (refs.replayEpoch !== epoch) return;
      refs.feedSeat = step.kind === 'pay' && step.by < 0 ? step.target ?? -1 : step.by ?? -1;
      await replayStep(step, epoch, levelChanges.get(i), jailMiss.get(i));
    }
    fx.clearMovingPawns();
  };

  const seatOf = (userId: string | undefined): number => (userId ? get().players.findIndex((p) => p.id === userId) : -1);

  const replayFinale = async (state: TycoonView, epoch: number): Promise<void> => {
    refs.incoming = state;
    set({ deadline: 0, timerLeftMs: 0, turnExpired: false });
    const openCard = get().cardFx;
    if (openCard) {
      flushSync(() => set({ replaying: true }));
      await fx.flyCardBack(openCard.deck);
      if (epoch !== refs.replayEpoch) return;
      flushSync(() => set({ cardFx: null }));
    }
    await replaySteps(state.steps, epoch, false);
    if (epoch === refs.replayEpoch) refs.incoming = null;
  };

  const handleMatchOver = (data: MatchOverData<TycoonView>) => {
    if (data.matchId === refs.leftMatchId || data.matchId !== get().matchId || !markMatch(`over:${data.matchId}`)) return;
    const epoch = refs.replayEpoch;
    queueReplay(async () => {
      if (epoch !== refs.replayEpoch) return;
      setTempo(get().speed);
      const state = data.state;
      const aborted = data.reason === 'aborted';
      if (!aborted && hasUnseenFinale(get().view, state)) {
        await replayFinale(state, epoch);
        if (epoch !== refs.replayEpoch) return;
      }
      snapState(state);
      const { you, players, practice } = get();
      const ranked = (data.rankings ?? []).slice().sort((x, y) => x.place - y.place).map((entry) => seatOf(entry.userId)).filter((seat) => seat >= 0);
      const order = ranked.length > 0 ? ranked : state.players.map((_, seat) => seat).sort((x, y) => worth(state, y) - worth(state, x));
      const rows: RankRow[] = order.map((seat, i) => ({
        seat,
        place: i + 1,
        name: players[seat]?.name ?? '?',
        worth: worth(state, seat),
        bankrupt: state.players[seat]?.bankrupt ?? false,
        quit: state.players[seat]?.quit ?? false,
      }));
      const spectator = get().spectating;
      if (aborted) {
        refs.revealing = false;
        bridge.gameOver({ matchId: data.matchId, winnerId: data.winnerId, reason: data.reason, won: false });
        if (!practice && !spectator) bridge.refreshUser();
        set({
          result: { matchId: data.matchId, rows, myPlace: 0, aborted: true, reasonText: data.bet ? 'Tiền cược đã được hoàn lại' : 'Ván không được tính', ...(spectator ? { spectator } : {}) },
          myTurn: false,
          replaying: false,
          sheet: null,
          cardFx: null,
          deadline: 0,
        });
        return;
      }
      const myPlace = spectator ? 0 : (rows.find((row) => row.seat === you)?.place ?? rows.length);
      const forfeited = refs.forfeitedMatchId === data.matchId;
      const story = endStory({ state, you, order, nameOf: seatName, reason: data.reason, forfeited, bankruptText: refs.bankruptText });
      const profile = get().profile ?? GUEST_PROFILE;
      if (practice) saveBotHistory(profile.id, botHistoryEntry(state, order, you, profile, get().lastBots, Date.now()));
      const revealMs = story.tiles.length > 0 ? WIN_REVEAL_MS : RESULT_REVEAL_MS;
      refs.revealing = true;
      setTempo(1);
      pushLog(`Hết ván: ${story.headline}`, myPlace === 1 ? 'up' : 'neutral', { kind: 'info', feed: 'Ván đã kết thúc' });
      set({ sheet: null, ...(story.tiles.length > 0 ? { winFx: { seat: state.winner, tiles: story.tiles } } : {}) });
      void fx.winBanner(story.banner, story.headline, revealMs - BANNER_SWEEP_MS);
      await hold(revealMs);
      refs.revealing = false;
      if (epoch !== refs.replayEpoch || get().boardMode !== 'playing') return;
      playSound(myPlace === 1 || spectator ? 'win' : 'lose');
      fx.celebrateResult(myPlace === 1, order[0] ?? 0);
      bridge.gameOver({ matchId: data.matchId, winnerId: data.winnerId, reason: data.reason, won: myPlace === 1 });
      bridge.attention({ reason: ARCADE_ATTENTION_REASON.GameOver });
      const meId = players[you]?.id;
      const exp = data.expGains?.find((entry) => entry.userId === meId)?.exp;
      const kenDelta = practice || !data.bet || !data.winnerId ? undefined : myPlace === 1 ? (data.kenDelta ?? data.payout ?? 0) : -data.bet;
      const bet = data.bet ?? 0;
      const rowsWithKen = practice || spectator || bet <= 0 || !data.winnerId ? rows : rows.map((row) => ({ ...row, kenDelta: row.place === 1 ? (data.kenDelta ?? 0) : -bet }));
      if (!practice && !spectator) bridge.refreshUser();
      set({
        result: { matchId: data.matchId, rows: rowsWithKen, myPlace, reasonText: story.headline, detail: story.detail, winTiles: story.tiles, eliminated: Boolean(state.players[you]?.quit) && !forfeited, ...(spectator ? { spectator } : { kenDelta, exp }) },
        myTurn: false,
        replaying: false,
        sheet: null,
        cardFx: null,
        deadline: 0,
      });
    });
  };

  const sendNow = (move: Move) => {
    const session = matchSession();
    if (!session) return;
    set({ movePending: true });
    session.sendMove(get().matchId, move);
  };

  const settle = (state: TycoonView, serverDeadline: number, turnChanged: boolean) => {
    flushSync(() => set({ replaying: false }));
    if (state.finished) return;
    const deadline = refs.practice ? refs.practice.idle() : serverDeadline;
    announceTurn(state, deadline, turnChanged);
    const next = refs.pendingMoves.shift();
    if (next && state.turn === get().you && !get().turnExpired && !get().selfDisconnected) sendNow(next);
    else refs.pendingMoves = [];
  };

  const countTimeout = (timedOut: boolean) => {
    refs.timeouts = timedOut ? refs.timeouts + 1 : 0;
    if (refs.timeouts === TIMEOUT_LIMIT - 1) get().announce(`Bạn hết giờ ${refs.timeouts} lần liên tiếp, thêm lần nữa sẽ bị loại`, 'down');
  };

  const handleState = (data: StateData<TycoonView, Move>) => {
    if (data.matchId !== get().matchId) return;
    const epoch = refs.replayEpoch;
    refs.queuedStates += 1;
    queueReplay(async () => {
      refs.queuedStates -= 1;
      if (epoch !== refs.replayEpoch) return;
      const next = data.state;
      const before = get().view;
      const stale = () => epoch !== refs.replayEpoch;
      const behind = () => refs.queuedStates > 0;
      refs.incoming = next;
      setTempo(behind() ? CATCHUP_TEMPO : get().speed);
      set({ deadline: 0, timerLeftMs: 0, turnExpired: false });
      const openCard = data.lastMove?.type === 'CARD_ACK' ? get().cardFx : null;
      if (openCard) {
        flushSync(() => set({ replaying: true }));
        await fx.flyCardBack(openCard.deck);
        if (stale()) return;
        flushSync(() => set({ cardFx: null }));
      }
      const batchContinues = data.lastBy === get().you && refs.pendingMoves.length > 0;
      await replaySteps(next.steps ?? [], epoch, batchContinues);
      if (stale()) return;
      refs.incoming = null;
      const turnChanged = before != null && before.turn !== next.turn && !next.finished;
      snapState(next);
      if (turnChanged) {
        refs.feedSeat = -1;
        set({ feed: null });
        if (!behind()) await playTurnBanner(next);
        if (stale()) return;
      }
      settle(next, data.deadline, turnChanged);
      if (data.lastBy === get().you && !get().practice) countTimeout(data.autoMoved === true && !next.finished);
    });
  };

  const handleMatchFound = (data: MatchEntry, seats: SeatInfo[], spectating = false) => {
    if (!spectating && !data.resumed && !markMatch(`found:${data.matchId}`)) return;
    refs.replayEpoch += 1;
    refs.leftMatchId = '';
    refs.pendingMoves = [];
    refs.batchLevels = new Map();
    refs.incoming = null;
    refs.revealing = false;
    setTempo(get().speed);
    const epoch = refs.replayEpoch;
    const sameMatch = data.matchId === get().matchId;
    if (!sameMatch) {
      refs.bankruptText = '';
      refs.timeouts = 0;
    }
    const room = get().room;
    if (room && !spectating) {
      refs.matchRoomId = room.roomId;
      refs.matchRoomVoice = room.voice === true;
    } else if (!sameMatch) {
      refs.matchRoomId = '';
      refs.matchRoomVoice = false;
      refs.matchResumed = data.resumed === true;
    }
    set({
      boardMode: 'playing',
      setupOpen: false,
      roomsOpen: false,
      players: seats,
      you: data.you,
      matchId: data.matchId,
      matchSeq: get().matchSeq + 1,
      startedAt: data.state.startedAt ?? Date.now(),
      ...(sameMatch ? {} : { log: [] }),
      winFx: null,
      result: null,
      reviewing: false,
      awaySeats: {},
      sheet: null,
      spectating,
      spectators: spectating ? get().spectators : 0,
      viewerList: sameMatch ? get().viewerList : [],
      matchOwnerId: data.roomOwnerId ?? '',
      viewerChat: spectating && get().viewerChat,
      matchBet: data.bet ?? 0,
      betFloat: 0,
      ...(sameMatch ? {} : { matchChat: [], chatUnread: false, reactionFx: null }),
    });
    snapState(data.state);
    if (!data.resumed && !spectating) {
      refs.feedSeat = data.state.turn;
      pushLog(`Ván bắt đầu · ${seatName(data.state.turn)} đi trước`, 'neutral', { kind: 'info' });
    }
    startTimer();
    playSound('click');
    if (!spectating && !data.resumed && (data.bet ?? 0) > 0) {
      const seq = nextSeq();
      set({ betFloat: seq });
      scheduleTransient(() => {
        if (get().betFloat === seq) set({ betFloat: 0 });
      }, BET_FLOAT_MS);
    }
    bridge.attention({ reason: ARCADE_ATTENTION_REASON.MatchStarted, matchId: data.matchId });
    queueReplay(async () => {
      await sleep(SCREEN_IN_MS);
      if (epoch !== refs.replayEpoch) return;
      if (!data.resumed) await playTurnBanner(data.state);
      if (epoch !== refs.replayEpoch) return;
      settle(data.state, data.deadline, false);
    });
  };

  const leaveKickedMatch = () => {
    resetBoard();
    set({ roomsOpen: true });
    get().showNotice({ kind: 'notice', tone: 'warning', title: 'Đã bị mời ra', body: 'Chủ bàn đã mời bạn ra khỏi ván này.', okLabel: 'Đã hiểu' });
    refs.session?.listRooms();
  };

  const handleError = (data: ErrorData) => {
    refs.pendingMoves = [];
    refs.batchLevels = new Map();
    set({ movePending: false });
    const s = get();
    if (s.spectating && !s.result && data.code === GAME_ERROR_CODE.MatchNotFound) {
      resetBoard();
      set({ roomsOpen: true });
      get().showToast('Ván đã kết thúc');
      return;
    }
    if (s.spectating && !s.result && data.code === GAME_ERROR_CODE.SpectateKicked) {
      leaveKickedMatch();
      return;
    }
    if (s.spectating && data.code === GAME_ERROR_CODE.ViewerChatOff) set({ viewerChat: false, ...(s.sheet?.kind === 'chat' ? { sheet: null } : {}) });
    if (s.boardMode === 'playing' || s.room) get().showToast(errorText(data.code, data.message));
  };

  const onlineSeats = (players: PlayerInfo[]): SeatInfo[] => players.map((p) => ({ id: p.id, name: p.name, avatar: avatarIconUrl(p.vipType), bot: false }));

  const bindMatch = (session: TycoonSession, seats: (data: MatchFoundData<TycoonView>) => SeatInfo[]): Array<() => void> => {
    const active = () => session === matchSession();
    return [
      session.onMatchFound((data) => {
        if (!active()) {
          if (session !== refs.session) return;
          stopPractice();
          resetBoard();
          get().showToast('Bạn đang có ván online, đã chuyển về bàn');
        }
        handleMatchFound(data, seats(data));
      }),
      session.onState((data) => {
        if (active()) handleState(data);
      }),
      session.onMatchOver((data) => {
        if (active()) handleMatchOver(data);
      }),
      session.onError((data) => {
        if (active()) handleError(data);
      }),
    ];
  };

  const stopPractice = () => {
    refs.matchUnsubs.forEach((off) => off());
    refs.matchUnsubs = [];
    refs.practice?.disconnect();
    refs.practice = null;
  };

  const resetBoard = () => {
    refs.replayEpoch += 1;
    refs.pendingMoves = [];
    refs.batchLevels = new Map();
    refs.incoming = null;
    refs.revealing = false;
    setTempo(get().speed);
    stopTimer();
    clearTransientTimers();
    set({
      boardMode: 'idle',
      view: null,
      matchId: '',
      practice: false,
      positions: [],
      cash: [],
      tiles: [],
      myTurn: false,
      deadline: 0,
      timerLeftMs: 0,
      turnExpired: false,
      actedTurn: '',
      movePending: false,
      replaying: false,
      log: [],
      feed: null,
      diceFx: emptyDice(),
      cardFx: null,
      moneyFloats: [],
      matchBet: 0,
      betFloat: 0,
      barsOn: false,
      sheet: null,
      result: null,
      reviewing: false,
      winFx: null,
      awaySeats: {},
      selfDisconnected: false,
      spectating: false,
      spectators: 0,
      viewerList: [],
      matchOwnerId: '',
      viewerChat: false,
      matchChat: [],
      chatUnread: false,
      reactionFx: null,
    });
  };

  const stopWatching = () => {
    refs.session?.spectateLeave(get().matchId);
    resetBoard();
    set({ roomsOpen: true });
  };

  const leaveToLobby = () => {
    stopPractice();
    resetBoard();
    set({ notice: null, noticeQueue: [] });
  };

  const bindSession = (session: TycoonSession) => {
    refs.sessionUnsubs.forEach((off) => off());
    refs.sessionUnsubs = [
      session.onUserInfo((data) => {
        set({ online: 'ready', profile: { id: data.id, username: data.username, vipType: data.vipType ?? null, ken: data.ken, maxBet: data.maxBet ?? null } });
      }),
      session.onRoomState((data) => {
        if (data.watcher || refs.practice) return;
        set({ room: data, roomsOpen: false });
      }),
      session.onRoomSync((data) => {
        const s = get();
        if (s.boardMode === 'playing' && !s.practice && !s.spectating && !s.result && s.matchId && !refs.handledMatches.includes(`over:${s.matchId}`)) {
          const backToRoom = Boolean(data.roomId) && s.room?.roomId === data.roomId;
          resetBoard();
          set({ ...(backToRoom ? {} : { room: null, roomChat: [], roomsOpen: true }) });
          get().showNotice({ kind: 'notice', tone: 'warning', icon: 'wifi-off', title: 'Đã rời ván', body: 'Bạn mất kết nối quá lâu nên đã rời ván đang chơi.', okLabel: 'Đã hiểu' });
          return;
        }
        if (!data.roomId && s.room) {
          set({ room: null, roomChat: [], ...(s.boardMode === 'playing' ? {} : { roomsOpen: true }) });
          if (s.boardMode !== 'playing') get().showToast('Kết nối bị gián đoạn, bạn đã rời bàn');
        }
      }),
      session.onRoomClosed((data) => {
        const s = get();
        if (s.room?.roomId !== data.roomId) return;
        if (s.boardMode === 'playing' && !s.practice) {
          set({ room: null, roomChat: [] });
          return;
        }
        set({ room: null, roomChat: [], roomsOpen: true });
        if (data.reason !== 'guest_left') get().showToast(roomClosedText(data.reason));
        session.listRooms();
      }),
      session.onRoomKicked((data) => {
        if (get().room?.roomId !== data.roomId) return;
        set({ room: null, roomChat: [], roomsOpen: true });
        get().showNotice({ kind: 'notice', tone: 'warning', title: 'Đã bị mời ra', body: 'Chủ bàn đã mời bạn ra khỏi bàn.', okLabel: 'Đã hiểu' });
        bridge.attention({ reason: ARCADE_ATTENTION_REASON.RoomKicked });
        session.listRooms();
      }),
      session.onChat((data) => {
        if (data.roomId && data.roomId === get().room?.roomId) set((s) => ({ roomChat: [...s.roomChat.slice(-49), data] }));
        if (data.matchId && data.matchId === get().matchId && !get().practice) {
          const mine = data.userId === selfUserId();
          set((s) => ({ matchChat: [...s.matchChat.slice(-49), data], chatUnread: s.chatUnread || (s.sheet?.kind !== 'chat' && !mine) }));
          if (!get().spectating && !mine && !data.spectator) bridge.attention({ reason: ARCADE_ATTENTION_REASON.NewChat });
        }
      }),
      session.onChatDeleted((data) => {
        if (data.matchId === get().matchId) set((s) => ({ matchChat: s.matchChat.filter((msg) => msg.id !== data.messageId) }));
      }),
      session.onReaction((data) => {
        const s = get();
        if (data.matchId !== s.matchId || s.practice) return;
        const seat = seatOf(data.userId);
        if (seat >= 0) set({ reactionFx: { seq: nextSeq(), seat, type: data.type } });
      }),
      session.onOpponentDisconnected((data) => {
        if (refs.practice) return;
        const seat = seatOf(data.userId);
        if (seat < 0) return;
        set((s) => ({ awaySeats: { ...s.awaySeats, [seat]: data.graceDeadline } }));
        bridge.attention({ reason: ARCADE_ATTENTION_REASON.OpponentDisconnected });
      }),
      session.onOpponentReconnected((data) => {
        if (refs.practice) return;
        const seat = seatOf(data?.userId);
        set((s) => {
          const awaySeats = { ...s.awaySeats };
          if (seat >= 0) delete awaySeats[seat];
          else Object.keys(awaySeats).forEach((key) => delete awaySeats[Number(key)]);
          return { awaySeats };
        });
        if (data?.deadline != null && data.turn === get().view?.turn && get().myTurn) set({ deadline: data.deadline });
      }),
      session.onConnectionChange((connected) => {
        set({ selfDisconnected: !connected && get().boardMode === 'playing' && !get().practice });
        if (connected && get().online !== 'ready' && get().profile) set({ online: 'ready' });
        if (connected && get().spectating && !get().result) session.spectateJoin(get().matchId);
      }),
      session.onConnectionError(() => {
        if (get().online === 'connecting') set({ online: 'offline' });
      }),
      session.onSpectateJoined((data) => {
        const rejoin = get().spectating && data.matchId === get().matchId;
        if (refs.practice || (get().boardMode === 'playing' && !rejoin)) {
          session.spectateLeave(data.matchId);
          return;
        }
        set({ spectators: data.spectators, viewerChat: data.viewerChat === true, room: null, roomChat: [] });
        handleMatchFound({ matchId: data.matchId, state: data.state, deadline: data.deadline, you: -1, resumed: true, bet: data.bet, roomOwnerId: data.roomOwnerId }, onlineSeats(data.players), true);
      }),
      session.onSpectators((data) => {
        if (data.matchId !== get().matchId) return;
        const viewersOpen = get().sheet?.kind === 'viewers';
        set({ spectators: data.spectators.length, viewerList: data.spectators, ...(viewersOpen && data.spectators.length === 0 ? { sheet: null } : {}) });
      }),
      session.onSpectateLeft((data) => {
        const s = get();
        if (!s.spectating || data.matchId !== s.matchId || s.result || data.reason === SPECTATE_LEFT_REASON.MatchOver) return;
        if (data.reason === SPECTATE_LEFT_REASON.Kicked) {
          leaveKickedMatch();
          return;
        }
        resetBoard();
        set({ roomsOpen: true });
        get().showToast(SPECTATE_ENDED_TEXT);
      }),
      ...bindMatch(session, (data) => onlineSeats(data.players)),
    ];
  };

  const beginPractice = (bots: BotSetupItem[]) => {
    if (bots.length === 0) return;
    leaveToLobby();
    const lineup = bots.slice(0, MAX_BOTS);
    const profile = get().profile ?? GUEST_PROFILE;
    set({ room: null, roomChat: [] });
    const session = createPracticeSession({ user: { id: profile.id, username: profile.username, vipType: profile.vipType }, bots: lineup, speed: () => get().speed });
    const seats: SeatInfo[] = [
      { id: session.players[0].id, name: 'Bạn', avatar: avatarIconUrl(null), bot: false },
      ...lineup.map((item, index) => ({ id: session.players[index + 1].id, name: botName(index), avatar: botAvatarUrl, bot: true, level: item.level })),
    ];
    refs.practice = session;
    set({ practice: true, lastBots: lineup.map((item) => ({ ...item })) });
    refs.matchUnsubs.forEach((off) => off());
    refs.matchUnsubs = bindMatch(session, () => seats);
    session.start();
  };

  return {
    profile: null,
    online: 'connecting',
    room: null,
    roomChat: [],
    awaySeats: {},
    selfDisconnected: false,
    spectating: false,
    spectators: 0,
    viewerList: [],
    matchOwnerId: '',
    viewerChat: false,
    matchChat: [],
    chatUnread: false,
    reactionFx: null,
    reactionReadyAt: 0,
    soundOn: readSound(),
    voice: VOICE_IDLE,
    speed: readPref(SPEED_KEY) === '2' ? 2 : 1,
    rulesOpen: false,
    setupOpen: false,
    roomsOpen: false,
    leaderboardOpen: false,
    historyOpen: false,
    lobbyFocus: null,
    lastBots: [],

    boardMode: 'idle',
    players: [],
    you: 0,
    view: null,
    matchId: '',
    practice: false,
    positions: [],
    cash: [],
    tiles: [],
    myTurn: false,
    deadline: 0,
    timerLeftMs: 0,
    turnExpired: false,
    actedTurn: '',
    movePending: false,
    replaying: false,
    matchSeq: 0,
    startedAt: 0,
    log: [],

    feed: null,
    diceFx: emptyDice(),
    cardFx: null,
    moneyFloats: [],
    matchBet: 0,
    betFloat: 0,
    barsOn: false,
    sheet: null,

    result: null,
    reviewing: false,
    winFx: null,
    toast: null,
    notice: null,
    noticeId: 0,
    noticeQueue: [],

    init() {
      refs.disposed = false;
      setSoundEnabled(get().soundOn);
      bridge.ready();
      get().connect();
    },

    connect() {
      if (refs.session || refs.connecting) return;
      refs.connecting = true;
      set({ online: 'connecting' });
      joinGame<TycoonView, Move>(GAME_ID)
        .then((session) => {
          refs.connecting = false;
          if (refs.disposed) {
            session.disconnect();
            return;
          }
          refs.session = session;
          bindSession(session);
          attachVoice(session);
        })
        .catch(() => {
          refs.connecting = false;
          if (!refs.disposed) set({ online: 'offline' });
        });
    },

    retryOnline() {
      if (get().online !== 'offline') return;
      if (refs.session) {
        set({ online: 'connecting' });
        return;
      }
      get().connect();
    },

    session() {
      return refs.session;
    },

    leaveRoom() {
      const roomId = get().room?.roomId;
      set({ room: null, roomChat: [], roomsOpen: true });
      refs.session?.leaveRoom(roomId);
      refs.session?.listRooms();
    },

    setReady(ready: boolean) {
      const roomId = get().room?.roomId;
      if (roomId) refs.session?.setRoomReady(roomId, ready);
    },

    startRoom() {
      const roomId = get().room?.roomId;
      if (roomId) refs.session?.startRoom(roomId);
    },

    kickMember(userId: string) {
      const roomId = get().room?.roomId;
      if (roomId) refs.session?.kickRoomMember(roomId, userId);
    },

    sendRoomChat(text: string) {
      const roomId = get().room?.roomId;
      const trimmed = text.trim();
      if (roomId && trimmed) refs.session?.sendRoomChat(roomId, trimmed);
    },

    watchMatch(matchId: string, voice = false) {
      const session = refs.session;
      if (!session || !matchId || get().online !== 'ready' || get().boardMode === 'playing') return false;
      refs.watchVoice = voice;
      session.spectateJoin(matchId);
      return true;
    },

    toggleMic() {
      toggleVoiceMic(refs.voice, get().voice, get().showToast);
    },

    toggleSpeaker() {
      refs.voice?.setSpeaker(!get().voice.speakerOn);
    },

    togglePeerMuted(userId: string) {
      refs.voice?.setPeerMuted(userId, !get().voice.mutedIds.includes(userId));
    },

    dispose() {
      refs.disposed = true;
      leaveToLobby();
      refs.sessionUnsubs.forEach((off) => off());
      refs.sessionUnsubs = [];
      refs.voice?.destroy();
      refs.voice = null;
      refs.session?.disconnect();
      refs.session = null;
      if (refs.toastTimer) clearTimeout(refs.toastTimer);
      refs.toastTimer = 0;
      set({ toast: null, rulesOpen: false, setupOpen: false, roomsOpen: false, leaderboardOpen: false, historyOpen: false, lobbyFocus: null });
    },

    setSpeed(speed: 1 | 2) {
      writePref(SPEED_KEY, String(speed));
      set({ speed });
    },

    skipReplay() {
      if (get().replaying && !refs.revealing) setTempo(SKIP_TEMPO);
    },

    toggleSound() {
      const soundOn = !get().soundOn;
      writeSound(soundOn);
      setSoundEnabled(soundOn);
      set({ soundOn });
      if (soundOn) playSound('click');
    },

    exitGame() {
      bridge.exit();
    },

    setRulesOpen(open: boolean) {
      set({ rulesOpen: open });
    },

    setSetupOpen(open: boolean) {
      if (open) playSound('click');
      set({ setupOpen: open });
    },

    setRoomsOpen(open: boolean) {
      if (open) playSound('click');
      set({ roomsOpen: open });
    },

    setLeaderboardOpen(open: boolean) {
      if (open) playSound('click');
      set({ leaderboardOpen: open, lobbyFocus: open ? null : 'leaderboard' });
    },

    setHistoryOpen(open: boolean) {
      if (open) playSound('click');
      set({ historyOpen: open, lobbyFocus: open ? null : 'history' });
    },

    clearLobbyFocus() {
      set({ lobbyFocus: null });
    },

    startGame(bots: BotSetupItem[]) {
      beginPractice(bots);
    },

    sendMove(move: Move) {
      get().sendMoves([move]);
    },

    sendMoves(moves: Move[]) {
      const { boardMode, myTurn, movePending, replaying, result, turnExpired, selfDisconnected } = get();
      if (boardMode !== 'playing' || !myTurn || movePending || replaying || result || turnExpired || moves.length === 0) return;
      if (selfDisconnected) {
        get().showToast('Mất kết nối, đang nối lại…');
        return;
      }
      playSound('click');
      set({ actedTurn: turnKey(get().matchId, get().view) });
      refs.pendingMoves = moves.slice(1);
      refs.batchLevels = new Map();
      sendNow(moves[0]);
    },

    openSheet(sheet: Sheet) {
      if (get().result && !get().reviewing) return;
      set(sheet?.kind === 'chat' ? { sheet, chatUnread: false } : { sheet });
    },

    sendMatchChat(text: string) {
      const trimmed = text.trim();
      const { matchId, practice, spectating, viewerChat } = get();
      if (trimmed && matchId && !practice && (!spectating || viewerChat)) refs.session?.sendChat(matchId, trimmed);
    },

    deleteMatchChat(messageId: string) {
      const s = get();
      if (messageId && s.matchId && !s.practice && !s.spectating && s.matchOwnerId === selfUserId()) refs.session?.deleteChat(s.matchId, messageId);
    },

    kickViewer(userId: string, name: string) {
      const s = get();
      if (!userId || !s.matchId || s.practice || s.spectating || s.result || s.matchOwnerId !== selfUserId()) return;
      const matchId = s.matchId;
      get().showNotice({
        kind: 'confirm',
        tone: 'danger',
        title: 'Mời người xem ra',
        body: `@${name} sẽ không xem tiếp được ván này.`,
        okLabel: 'Mời ra',
        onOk: () => {
          if (get().matchId === matchId && !get().result) refs.session?.kickSpectator(matchId, userId);
        },
      });
    },

    sendReaction(type: GameReactionType) {
      const { matchId, practice, spectating, reactionReadyAt } = get();
      const now = Date.now();
      if (!matchId || practice || spectating || now < reactionReadyAt) return;
      set({ reactionReadyAt: now + REACTION_COOLDOWN_MS });
      refs.session?.sendReaction(matchId, type);
    },

    closeSheet() {
      set({ sheet: null });
    },

    forfeitMatch() {
      if (!get().matchId || get().result || get().spectating || matchEnded() || iQuit()) return;
      get().showNotice({
        kind: 'confirm',
        tone: 'danger',
        title: 'Bỏ cuộc',
        body: 'Bạn sẽ bị tính phá sản và xếp cuối. Kết thúc ván ngay?',
        okLabel: 'Bỏ cuộc',
        onOk: () => {
          const session = matchSession();
          if (!session || get().result || matchEnded() || iQuit()) return;
          refs.replayEpoch += 1;
          refs.pendingMoves = [];
          set({ replaying: false, movePending: false, myTurn: false, deadline: 0 });
          refs.forfeitedMatchId = get().matchId;
          session.forfeit(get().matchId);
        },
      });
    },

    exitMatch() {
      if (get().result) {
        get().closeResult();
        return;
      }
      if (get().spectating) {
        stopWatching();
        return;
      }
      const online = !get().practice;
      const leave = () => {
        if (online && refs.session && get().matchId) {
          refs.leftMatchId = get().matchId;
          const roomId = get().room?.roomId;
          if (!matchEnded()) refs.session.forfeit(get().matchId, true);
          else if (roomId) refs.session.leaveRoom(roomId);
          set({ room: null, roomChat: [] });
        }
        leaveToLobby();
      };
      if (matchEnded() || (online && iQuit())) {
        leave();
        return;
      }
      get().showNotice({
        kind: 'confirm',
        tone: 'danger',
        title: 'Về sảnh',
        body: online ? 'Rời ván online sẽ bị tính bỏ cuộc và xếp cuối. Về sảnh chứ?' : 'Ván đang chơi sẽ bị huỷ. Về sảnh chứ?',
        okLabel: 'Về sảnh',
        onOk: leave,
      });
    },

    setReviewing(on: boolean) {
      if (get().result) set({ reviewing: on, sheet: null });
    },

    closeResult() {
      if (get().practice) {
        leaveToLobby();
        return;
      }
      if (get().spectating) {
        stopWatching();
        return;
      }
      const roomId = get().room?.roomId;
      const quit = Boolean(get().view?.players[get().you]?.quit);
      resetBoard();
      if (roomId && !quit) refs.session?.leaveRoom(roomId);
      set({ room: null, roomChat: [] });
    },

    playAgain() {
      if (get().practice) {
        beginPractice(get().lastBots);
        return;
      }
      const quit = Boolean(get().view?.players[get().you]?.quit);
      resetBoard();
      if (quit) set({ room: null, roomChat: [] });
      if (!get().room) set({ roomsOpen: true });
    },

    announce(text: string, tone: LogLine['tone']) {
      if (refs.incoming?.finished) return;
      pushLog(text, tone, { kind: 'info' });
      get().showToast(text);
    },

    warnWin(text: string, feed: string, seat: number) {
      if (refs.incoming?.finished) return;
      pushLog(text, seat === get().you ? 'up' : 'down', { kind: 'info', seat, feed });
    },

    showToast(text: string) {
      if (refs.toastTimer) clearTimeout(refs.toastTimer);
      set({ toast: text });
      refs.toastTimer = setTimeout(() => set({ toast: null }), TOAST_MS);
    },

    clearToast() {
      if (refs.toastTimer) clearTimeout(refs.toastTimer);
      refs.toastTimer = 0;
      set({ toast: null });
    },

    showNotice(notice: NoticeState) {
      if (get().notice) {
        set({ noticeQueue: [...get().noticeQueue, notice] });
        return;
      }
      set({ notice, noticeId: get().noticeId + 1 });
    },

    closeNotice(notice: NoticeState) {
      if (get().notice !== notice) {
        set({ noticeQueue: get().noticeQueue.filter((queued) => queued !== notice) });
        return;
      }
      const [next = null, ...rest] = get().noticeQueue;
      set({ notice: next, noticeId: get().noticeId + 1, noticeQueue: rest });
    },
  };
});
