export const C2S = {
  QueueJoin: 'QUEUE_JOIN',
  QueueLeave: 'QUEUE_LEAVE',
  Move: 'MOVE',
  ChatSend: 'CHAT_SEND',
  ChatDelete: 'CHAT_DELETE',
  ReactionSend: 'REACTION_SEND',
  Forfeit: 'FORFEIT',
  RoomCreate: 'ROOM_CREATE',
  RoomJoin: 'ROOM_JOIN',
  RoomLeave: 'ROOM_LEAVE',
  RoomList: 'ROOM_LIST',
  RoomKick: 'ROOM_KICK',
  RoomReady: 'ROOM_READY',
  RoomStart: 'ROOM_START',
  RoomSeats: 'ROOM_SEATS',
  Leaderboard: 'LEADERBOARD',
  History: 'HISTORY',
  SpectateList: 'SPECTATE_LIST',
  SpectateJoin: 'SPECTATE_JOIN',
  SpectateLeave: 'SPECTATE_LEAVE',
  SpectateKick: 'SPECTATE_KICK',
  RoomWatch: 'ROOM_WATCH',
  RoomUnwatch: 'ROOM_UNWATCH',
  VoiceToken: 'VOICE_TOKEN',
} as const;

export const S2C = {
  UserInfo: 'USER_INFO',
  QueueWaiting: 'QUEUE_WAITING',
  MatchFound: 'MATCH_FOUND',
  State: 'STATE',
  ChatMessage: 'CHAT_MESSAGE',
  ChatDeleted: 'CHAT_DELETED',
  Reaction: 'REACTION',
  MatchOver: 'MATCH_OVER',
  Error: 'ERROR',
  RoomList: 'ROOM_LIST',
  RoomUpsert: 'ROOM_UPSERT',
  RoomRemoved: 'ROOM_REMOVED',
  RoomWaiting: 'ROOM_WAITING',
  RoomState: 'ROOM_STATE',
  RoomSync: 'ROOM_SYNC',
  RoomClosed: 'ROOM_CLOSED',
  RoomKicked: 'ROOM_KICKED',
  OpponentDisconnected: 'OPPONENT_DISCONNECTED',
  OpponentReconnected: 'OPPONENT_RECONNECTED',
  Leaderboard: 'LEADERBOARD',
  History: 'HISTORY',
  SpectateList: 'SPECTATE_LIST',
  SpectateJoined: 'SPECTATE_JOINED',
  SpectateLeft: 'SPECTATE_LEFT',
  Spectators: 'SPECTATORS',
  VoiceToken: 'VOICE_TOKEN',
} as const;

export const VOICE_ERROR = {
  disabled: 'VOICE_DISABLED',
  notMember: 'VOICE_NOT_MEMBER',
  unavailable: 'VOICE_UNAVAILABLE',
} as const;

export const SPECTATE_LEFT_REASON = {
  Left: 'left',
  MatchOver: 'match_over',
  Kicked: 'kicked',
} as const;

export type SpectateLeftReason = (typeof SPECTATE_LEFT_REASON)[keyof typeof SPECTATE_LEFT_REASON];

export const GAME_ERROR_CODE = {
  AlreadyInRoom: 'ALREADY_IN_ROOM',
  BetNotAllowed: 'BET_NOT_ALLOWED',
  WrongPassword: 'WRONG_PASSWORD',
  RoomNotFound: 'ROOM_NOT_FOUND',
  OwnRoom: 'OWN_ROOM',
  RoomBusy: 'ROOM_BUSY',
  RoomCreateFailed: 'ROOM_CREATE_FAILED',
  RoomFull: 'ROOM_FULL',
  RoomJoinFailed: 'ROOM_JOIN_FAILED',
  RoomLeaveFailed: 'ROOM_LEAVE_FAILED',
  RoomListFailed: 'ROOM_LIST_FAILED',
  RoomMemberNotFound: 'ROOM_MEMBER_NOT_FOUND',
  RoomMismatch: 'ROOM_MISMATCH',
  RoomNotReady: 'ROOM_NOT_READY',
  RoomSeatsInvalid: 'ROOM_SEATS_INVALID',
  RoomStartFailed: 'ROOM_START_FAILED',
  RoomUpdateFailed: 'ROOM_UPDATE_FAILED',
  NotRoomOwner: 'NOT_ROOM_OWNER',
  InRoom: 'IN_ROOM',
  InvalidBet: 'INVALID_BET',
  InvalidPassword: 'INVALID_PASSWORD',
  InsufficientKen: 'INSUFFICIENT_KEN',
  ChatRateLimited: 'CHAT_RATE_LIMITED',
  ChatTooLong: 'CHAT_TOO_LONG',
  InvalidChat: 'INVALID_CHAT',
  InvalidReaction: 'INVALID_REACTION',
  RoomNotFull: 'ROOM_NOT_FULL',
  NotRoomMember: 'NOT_ROOM_MEMBER',
  InvalidMove: 'INVALID_MOVE',
  MatchMismatch: 'MATCH_MISMATCH',
  MatchStartFailed: 'MATCH_START_FAILED',
  NoMatch: 'NO_MATCH',
  NotYourTurn: 'NOT_YOUR_TURN',
  ReactionRateLimited: 'REACTION_RATE_LIMITED',
  SpectateFailed: 'SPECTATE_FAILED',
  SpectateFull: 'SPECTATE_FULL',
  SpectateNotSupported: 'SPECTATE_NOT_SUPPORTED',
  SpectateOwnMatch: 'SPECTATE_OWN_MATCH',
  SpectateNotAllowed: 'SPECTATE_NOT_ALLOWED',
  ViewerChatOff: 'VIEWER_CHAT_OFF',
  SpectateKicked: 'SPECTATE_KICKED',
  SpectatorNotFound: 'SPECTATOR_NOT_FOUND',
  MatchNotFound: 'MATCH_NOT_FOUND',
  StateSaveFailed: 'STATE_SAVE_FAILED',
  UnknownGame: 'UNKNOWN_GAME',
  UserInfoFailed: 'USER_INFO_FAILED',
} as const;

export type GameErrorCode = (typeof GAME_ERROR_CODE)[keyof typeof GAME_ERROR_CODE];

export const GAME_REACTION_TYPE = {
  Like: 'LIKE',
  Love: 'LOVE',
  Haha: 'HAHA',
  Wow: 'WOW',
  Sad: 'SAD',
  Angry: 'ANGRY',
} as const;

export type GameReactionType = (typeof GAME_REACTION_TYPE)[keyof typeof GAME_REACTION_TYPE];

export interface Envelope {
  type: string;
  data?: unknown;
}

export interface PlayerInfo {
  id: string;
  name: string;
  vipType?: string | null;
  level?: number;
}

export interface UserInfoData {
  id: string;
  username: string;
  vipType?: string | null;
  vipDays: number;
  ken: number;
  maxBet?: number;
  level?: number;
  exp?: number;
}

export type LeaderboardPeriod = 'day' | 'week' | 'month';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  vipType?: string | null;
  ken: number;
  wins?: number;
  losses?: number;
  matches?: number;
  level?: number;
  exp?: number;
}

export type LeaderboardBoard = 'wins' | 'level';

export interface LeaderboardData {
  period: LeaderboardPeriod;
  board?: LeaderboardBoard;
  from: number;
  to: number;
  items: LeaderboardEntry[];
  me?: LeaderboardEntry;
  error?: string;
}

export type MatchHistoryOutcome = 'win' | 'lose' | 'draw';

export interface MatchHistoryEntry {
  id: string;
  playedAt: number;
  opponentId: string;
  opponentName: string;
  opponentVipType?: string | null;
  bet: number;
  outcome: MatchHistoryOutcome;
  kenDelta: number;
  playerCount?: number;
  place?: number;
  endReason?: string;
  exitReason?: string;
  players?: MatchHistoryPlayer[];
}

export interface MatchHistoryPlayer {
  userId: string;
  username: string;
  vipType?: string | null;
  place?: number;
  kenDelta?: number;
  exitReason?: string;
}

export interface MatchHistoryData {
  items: MatchHistoryEntry[];
  error?: string;
}

export interface MatchFoundData<TState = unknown> {
  matchId: string;
  gameId: string;
  players: PlayerInfo[];
  you: number;
  state: TState;
  turn: number;
  deadline: number;
  resumed?: boolean;
  bet?: number;
  roomOwnerId?: string;
}

export interface SpectateListEntry {
  matchId: string;
  roomId?: string;
  players: PlayerInfo[];
  bet?: number;
  startedAt: number;
  spectators: number;
}

export interface SpectateListData {
  matches: SpectateListEntry[];
}

export interface SpectateJoinedData<TState = unknown> {
  matchId: string;
  gameId: string;
  players: PlayerInfo[];
  state: TState;
  turn: number;
  deadline: number;
  bet?: number;
  roomOwnerId?: string;
  spectators: number;
  viewerChat?: boolean;
}

export interface SpectateLeftData {
  matchId: string;
  reason: SpectateLeftReason;
}

export interface SpectatorsData {
  matchId: string;
  spectators: PlayerInfo[];
}

export interface StateData<TState = unknown, TMove = unknown> {
  matchId: string;
  state: TState;
  turn: number;
  deadline: number;
  lastMove?: TMove;
  lastBy: number;
  autoMoved?: boolean;
}

export interface ChatMessageData {
  id?: string;
  matchId?: string;
  roomId?: string;
  userId: string;
  name: string;
  text: string;
  sentAt: number;
  spectator?: boolean;
}

export interface ChatDeletedData {
  matchId: string;
  messageId: string;
}

export interface ReactionData {
  matchId: string;
  userId: string;
  type: GameReactionType;
  sentAt: number;
}

export interface RankingEntry {
  userId: string;
  place: number;
}

export interface ExpGainEntry {
  userId: string;
  exp: number;
}

export interface MatchOverData<TState = unknown> {
  matchId: string;
  winnerId?: string;
  reason: 'win' | 'forfeit' | 'timeout' | 'disconnect' | 'draw' | 'aborted';
  state: TState;
  bet?: number;
  payout?: number;
  kenDelta?: number;
  rankings?: RankingEntry[];
  expGains?: ExpGainEntry[];
}

export interface ErrorData {
  code: string;
  message: string;
}

export interface RoomInfo {
  id: string;
  owner: string;
  ownerVipType?: string | null;
  bet: number;
  locked: boolean;
  players: number;
  maxPlayers?: number;
  full?: boolean;
  status?: 'waiting' | 'playing';
  matchId?: string;
  /** Set only when the creator chose; absent keeps the legacy rule (public rooms watchable). */
  allowSpectators?: boolean;
  voice?: boolean;
}

export interface RoomListData {
  rooms: RoomInfo[];
}

export interface RoomUpsertData {
  room: RoomInfo;
}

export interface RoomRemovedData {
  roomId: string;
}

export interface RoomWaitingData {
  roomId: string;
  bet: number;
  locked: boolean;
  maxPlayers?: number;
  allowSpectators?: boolean;
  voice?: boolean;
}

export interface RoomMember {
  id: string;
  name: string;
  owner: boolean;
  ready: boolean;
  vipType?: string | null;
  level?: number;
}

export interface RoomStateData {
  roomId: string;
  ownerId: string;
  youId: string;
  bet: number;
  locked: boolean;
  maxPlayers?: number;
  members: RoomMember[];
  /** Match whose completed board this waiting-room snapshot follows. */
  afterMatchId?: string;
  /** Sent to people watching the room from outside; youId is empty. */
  watcher?: boolean;
  allowSpectators?: boolean;
  viewerChat?: boolean;
  voice?: boolean;
}

export interface RoomSyncData {
  roomId?: string;
}

export interface RoomClosedData {
  roomId: string;
  reason: 'owner_left' | 'owner_disconnected' | 'owner_busy' | 'guest_left' | 'member_left' | 'left' | string;
}

export interface VoiceTokenRequest {
  roomId?: string;
  matchId?: string;
}

export interface VoiceTokenData {
  roomId?: string;
  url?: string;
  token?: string;
  canSpeak: boolean;
  error?: (typeof VOICE_ERROR)[keyof typeof VOICE_ERROR] | string;
}

export interface RoomKickedData {
  roomId: string;
  byUserId: string;
}

export interface OpponentDisconnectedData {
  graceDeadline: number;
  turnRemainingMs?: number;
  userId?: string;
}

export interface OpponentReconnectedData {
  userId?: string;
  /** Authoritative turn/deadline after a paused clock has been re-armed. */
  turn?: number;
  deadline?: number;
}
