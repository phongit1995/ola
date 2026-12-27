import {
  GAME_ERROR_CODE,
  GAME_REACTION_TYPE,
  S2C,
  type ChatMessageData,
  type ErrorData,
  type GameReactionType,
  type GameSession,
  type MatchFoundData,
  type MatchOverData,
  type ReactionData,
  type StateData,
} from '../src/sdk';
import { SIZE, checkWin, emptyState, type BotLevel, type CaroMove, type CaroState } from './types';
import { BOT_MARK, PLAYER_MARK, pickBotMove } from './botBrain';
import { botFinishLine, botGreeting, botMoveLine, botReply } from './helpers/botChat';

const TURN_MS = (Number(import.meta.env.VITE_GAME_TURN_SECONDS) || 45) * 1000;
const TURN_ANNOUNCE_MS = 1080;
const MAX_CHAT_LENGTH = 120;
const REACTION_COOLDOWN_MS = 800;

export const BOT_LEVELS: Record<BotLevel, { name: string; thinkMs: number }> = {
  easy: { name: 'Máy · Dễ', thinkMs: 350 },
  normal: { name: 'Máy · Thường', thinkMs: 500 },
  hard: { name: 'Máy · Khó', thinkMs: 650 },
  expert: { name: 'Máy · Siêu khó', thinkMs: 820 },
};

type Handler = (data: never) => void;
type ServerEventType = (typeof S2C)[keyof typeof S2C];

export function createBotSession(level: BotLevel): GameSession<CaroState, CaroMove> {
  const listeners = new Map<ServerEventType, Set<Handler>>();
  const sessionId =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  let state = emptyState();
  let matchId = '';
  let matchCount = 0;
  let playing = false;
  let playerTurn = true;
  let turnTimer: number | undefined;
  let botTimer: number | undefined;
  let lastPlayerChatAt = 0;
  let lastPlayerReactionAt = 0;
  let lastBotLine = '';
  const chatTimers = new Set<number>();

  const on = (type: ServerEventType, handler: Handler): (() => void) => {
    let set = listeners.get(type);
    if (!set) {
      set = new Set();
      listeners.set(type, set);
    }
    set.add(handler);
    return () => listeners.get(type)?.delete(handler);
  };

  const emit = (type: ServerEventType, data: unknown): void => {
    listeners.get(type)?.forEach((handler) => (handler as (d: unknown) => void)(data));
  };

  const clearTimers = (): void => {
    if (turnTimer) window.clearTimeout(turnTimer);
    if (botTimer) window.clearTimeout(botTimer);
    turnTimer = undefined;
    botTimer = undefined;
    chatTimers.forEach((timer) => window.clearTimeout(timer));
    chatTimers.clear();
  };

  const randomLine = (lines: readonly string[]): string => {
    const choices = lines.length > 1 ? lines.filter((line) => line !== lastBotLine) : lines;
    const line = choices[Math.floor(Math.random() * choices.length)];
    lastBotLine = line;
    return line;
  };

  const emitChat = (userId: 'you' | 'bot', name: string, text: string): void => {
    emit(S2C.ChatMessage, {
      matchId,
      userId,
      name,
      text,
      sentAt: Date.now(),
    } satisfies ChatMessageData);
  };

  const scheduleBotChat = (text: string, delayMs: number): void => {
    const scheduledMatchID = matchId;
    const timer = window.setTimeout(() => {
      chatTimers.delete(timer);
      if (!playing || matchId !== scheduledMatchID) return;
      emitChat('bot', BOT_LEVELS[level].name, text);
    }, delayMs);
    chatTimers.add(timer);
  };

  const deadline = (): number => Date.now() + TURN_MS;

  const armPlayerTimeout = (): void => {
    if (turnTimer) window.clearTimeout(turnTimer);
    turnTimer = window.setTimeout(() => finish('bot', 'timeout'), TURN_MS);
  };

  const finish = (winner: 'you' | 'bot' | null, reason: MatchOverData['reason']): void => {
    emitChat('bot', BOT_LEVELS[level].name, botFinishLine(winner, reason, randomLine));
    playing = false;
    clearTimers();
    emit(S2C.MatchOver, {
      matchId,
      winnerId: winner ?? '',
      reason,
      state,
    } satisfies MatchOverData<CaroState>);
  };

  const pushState = (turn: number, lastMove: CaroMove, lastBy: number): void => {
    emit(S2C.State, {
      matchId,
      state,
      turn,
      deadline: deadline(),
      lastMove,
      lastBy,
    } satisfies StateData<CaroState, CaroMove>);
  };

  const applyMove = (move: CaroMove, mark: number): void => {
    state.board[move.y * SIZE + move.x] = mark;
    state.moveCount++;
    state.lastX = move.x;
    state.lastY = move.y;
  };

  const botMove = (): void => {
    const move = pickBotMove(state.board, level);
    if (!move) {
      finish(null, 'draw');
      return;
    }
    applyMove(move, BOT_MARK);
    if (checkWin(state.board, move.x, move.y, BOT_MARK)) {
      pushState(-1, move, 1);
      finish('bot', 'win');
      return;
    }
    if (state.moveCount === SIZE * SIZE) {
      pushState(-1, move, 1);
      finish(null, 'draw');
      return;
    }
    playerTurn = true;
    armPlayerTimeout();
    pushState(0, move, 1);
    if (Math.random() < 0.25) scheduleBotChat(botMoveLine(level, randomLine), 350);
  };

  return {
    userId: 'you',

    joinQueue() {
      clearTimers();
      state = emptyState();
      matchCount++;
      matchId = `local-${sessionId}-${matchCount}`;
      playing = true;
      playerTurn = true;
      lastPlayerChatAt = 0;
      lastPlayerReactionAt = 0;
      armPlayerTimeout();
      emit(S2C.MatchFound, {
        matchId,
        gameId: 'caro',
        players: [
          { id: 'you', name: 'Bạn' },
          { id: 'bot', name: BOT_LEVELS[level].name },
        ],
        you: 0,
        state,
        turn: 0,
        deadline: deadline(),
      } satisfies MatchFoundData<CaroState>);
      scheduleBotChat(botGreeting(level, randomLine), 650 + Math.floor(Math.random() * 500));
    },

    leaveQueue() {},

    sendMove(_matchId: string, move: CaroMove) {
      if (!playing || !playerTurn) return;
      if (
        move.x < 0 ||
        move.x >= SIZE ||
        move.y < 0 ||
        move.y >= SIZE ||
        state.board[move.y * SIZE + move.x] !== 0
      ) {
        emit(S2C.Error, {
          code: GAME_ERROR_CODE.InvalidMove,
          message: 'Ô không hợp lệ',
        } satisfies ErrorData);
        return;
      }
      playerTurn = false;
      if (turnTimer) window.clearTimeout(turnTimer);
      applyMove(move, PLAYER_MARK);
      if (checkWin(state.board, move.x, move.y, PLAYER_MARK)) {
        pushState(-1, move, 0);
        finish('you', 'win');
        return;
      }
      if (state.moveCount === SIZE * SIZE) {
        pushState(-1, move, 0);
        finish(null, 'draw');
        return;
      }
      pushState(1, move, 0);
      botTimer = window.setTimeout(botMove, TURN_ANNOUNCE_MS + BOT_LEVELS[level].thinkMs);
    },

    sendChat(requestMatchID: string, text: string) {
      if (!playing || requestMatchID !== matchId) return;
      const characters = Array.from(text.trim());
      if (characters.length === 0) return;
      if (characters.length > MAX_CHAT_LENGTH) {
        emit(S2C.Error, {
          code: GAME_ERROR_CODE.ChatTooLong,
          message: 'Tin nhắn tối đa 120 ký tự',
        } satisfies ErrorData);
        return;
      }
      const now = Date.now();
      if (now - lastPlayerChatAt < 500) {
        emit(S2C.Error, {
          code: GAME_ERROR_CODE.ChatRateLimited,
          message: 'Bạn gửi tin nhắn quá nhanh',
        } satisfies ErrorData);
        return;
      }
      lastPlayerChatAt = now;
      const message = characters.join('');
      emitChat('you', 'Bạn', message);
      scheduleBotChat(botReply(message, level, randomLine), 700 + Math.floor(Math.random() * 900));
    },
    sendRoomChat() {},
    deleteChat() {},

    sendReaction(requestMatchID: string, type: GameReactionType) {
      if (!playing || requestMatchID !== matchId) return;
      if (!Object.values(GAME_REACTION_TYPE).includes(type)) {
        emit(S2C.Error, {
          code: GAME_ERROR_CODE.InvalidReaction,
          message: 'Cảm xúc không hợp lệ',
        } satisfies ErrorData);
        return;
      }
      const now = Date.now();
      if (now - lastPlayerReactionAt < REACTION_COOLDOWN_MS) {
        emit(S2C.Error, {
          code: GAME_ERROR_CODE.ReactionRateLimited,
          message: 'Bạn thả cảm xúc quá nhanh',
        } satisfies ErrorData);
        return;
      }
      lastPlayerReactionAt = now;
      emit(S2C.Reaction, {
        matchId,
        userId: 'you',
        type,
        sentAt: now,
      } satisfies ReactionData);
    },

    forfeit(_matchId: string) {
      if (playing) finish('bot', 'forfeit');
    },

    createRoom() {},
    joinRoom() {},
    leaveRoom() {},
    kickRoomMember() {},
    setRoomSeats() {},
    setRoomReady() {},
    startRoom() {},
    listRooms() {},
    getLeaderboard() {},
    getHistory() {},
    spectateList() {},
    spectateJoin() {},
    spectateLeave() {},
    kickSpectator() {},
    roomWatch() {},
    roomUnwatch() {},
    requestVoiceToken() {},

    onUserInfo: () => () => {},
    onRoomList: () => () => {},
    onRoomUpsert: () => () => {},
    onRoomRemoved: () => () => {},
    onRoomWaiting: () => () => {},
    onRoomState: () => () => {},
    onRoomSync: () => () => {},
    onRoomClosed: () => () => {},
    onRoomKicked: () => () => {},
    onQueueWaiting: (handler) => on(S2C.QueueWaiting, handler as Handler),
    onMatchFound: (handler) => on(S2C.MatchFound, handler as Handler),
    onState: (handler) => on(S2C.State, handler as Handler),
    onChat: (handler) => on(S2C.ChatMessage, handler as Handler),
    onReaction: (handler) => on(S2C.Reaction, handler as Handler),
    onMatchOver: (handler) => on(S2C.MatchOver, handler as Handler),
    onError: (handler) => on(S2C.Error, handler as Handler),
    onOpponentDisconnected: () => () => {},
    onOpponentReconnected: () => () => {},
    onLeaderboard: () => () => {},
    onHistory: () => () => {},
    onSpectateList: () => () => {},
    onSpectateJoined: () => () => {},
    onSpectateLeft: () => () => {},
    onSpectators: () => () => {},
    onChatDeleted: () => () => {},
    onVoiceToken: () => () => {},
    onConnectionChange: (handler) => {
      (handler as (c: boolean) => void)(true);
      return () => {};
    },
    onConnectionError: () => () => {},

    disconnect() {
      clearTimers();
      playing = false;
    },
  };
}
