import { MAX_ROUNDS, TIME_LIMIT_MS, WIN_GROUPS } from '../logic/constants';
import { worth } from '../logic/engine';
import { winningTiles } from '../logic/rules-hint';
import type { TycoonView } from '../logic/types';
import { formatMoney } from './format';

export const TIMEOUT_LIMIT = 3;

export type OverReason = 'win' | 'forfeit' | 'timeout' | 'disconnect' | 'draw' | 'aborted';

export interface EndStory {
  banner: string;
  headline: string;
  detail: string;
  tiles: number[];
}

export interface EndStoryInput {
  state: TycoonView;
  you: number;
  order: number[];
  nameOf: (seat: number) => string;
  reason: OverReason;
  forfeited: boolean;
  bankruptText: string;
}

const LEAVE_TEXT: Partial<Record<OverReason, string>> = {
  timeout: `hết giờ ${TIMEOUT_LIMIT} lần liên tiếp`,
  disconnect: 'mất kết nối quá lâu',
  forfeit: 'bỏ cuộc',
};

const INSTANT_GOAL = {
  groups: `trọn ${WIN_GROUPS} nhóm màu`,
  line: 'trọn thành phố một cạnh bàn',
  airports: 'đủ 4 sân bay',
} as const;

export function quitText(forfeited: boolean, reason?: OverReason): string {
  if (forfeited) return 'Bạn đã bỏ cuộc';
  if (reason === 'disconnect') return 'Bạn mất kết nối quá lâu nên bị loại';
  return `Bạn hết giờ ${TIMEOUT_LIMIT} lần liên tiếp nên bị loại`;
}

export function endStory({ state, you, order, nameOf, reason, forfeited, bankruptText }: EndStoryInput): EndStory {
  const winner = state.winner >= 0 ? state.winner : (order[0] ?? -1);
  const winnerName = nameOf(winner);
  const me = state.players[you];
  const iWon = winner === you;
  const banner = `${winnerName.toUpperCase()} THẮNG!`;
  const end = state.endReason;

  const instant = end === 'groups' || end === 'line' || end === 'airports' ? end : null;
  const tiles = instant ? winningTiles(state, winner, instant) : [];

  if (me?.quit) return { banner, headline: quitText(forfeited, reason), detail: `${winnerName} thắng ván này.`, tiles };
  if (me?.bankrupt) return { banner, headline: 'Bạn đã phá sản', detail: bankruptText || 'Bạn không đủ tiền trả nợ.', tiles };
  if (instant) {
    return {
      banner,
      headline: `${winnerName} gom ${INSTANT_GOAL[instant]}`,
      detail: iWon ? 'Gom đủ là thắng ngay, không cần chờ hết vòng.' : 'Ai gom đủ trước là thắng ngay, dù người khác còn nhiều tiền hơn.',
      tiles,
    };
  }
  if (end === 'time' || end === 'rounds') {
    const allGone = end === 'time' && reason === 'disconnect';
    const headline = allGone ? 'Mọi người đều mất kết nối' : end === 'time' ? `Hết ${TIME_LIMIT_MS / 60000} phút` : `Hết ${MAX_ROUNDS} vòng`;
    const top = worth(state, winner);
    const compare = me && !iWon ? `, bạn có ${formatMoney(worth(state, you))}` : '';
    return { banner, headline, detail: `Ai nhiều tài sản nhất (tiền mặt + đất + nhà) thì thắng. ${winnerName} có ${formatMoney(top)}${compare}.`, tiles };
  }
  const lastOut = state.bankruptOrder[state.bankruptOrder.length - 1] ?? -1;
  const how = state.players[lastOut]?.quit ? (LEAVE_TEXT[reason] ?? 'rời ván') : 'phá sản';
  return { banner, headline: lastOut >= 0 ? `${nameOf(lastOut)} ${how}` : 'Các đối thủ đã rời ván', detail: `Chỉ còn ${iWon ? 'bạn' : winnerName} trụ lại nên thắng ván.`, tiles };
}

export function hasUnseenFinale(before: TycoonView | null, final: TycoonView): boolean {
  if (!before || before.finished || !final.finished || (final.steps?.length ?? 0) === 0) return false;
  const gap = final.moveCount - before.moveCount;
  return gap === 0 || gap === 1;
}
