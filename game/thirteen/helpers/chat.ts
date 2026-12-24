import type { ChatMessageData } from '../../src/sdk';
import closeIcon from '../assets/icons/ic-close.svg';
import userMinusIcon from '../assets/icons/ic-user-minus.svg';

export const CHAT_TOOL_ICONS = { delete: closeIcon, kick: userMinusIcon } as const;
export const VIEWER_CHAT_PLACEHOLDER = 'Nhắn với bàn (bạn đang xem)...';
export const VIEWER_CHAT_OFF_TEXT = 'Bàn này không cho người xem trò chuyện';

export function chatKeys(messages: readonly ChatMessageData[]): string[] {
  const seen = new Map<string, number>();
  return messages.map((msg) => {
    const base = msg.id ?? `${msg.userId}-${msg.sentAt}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  });
}

export function canModerateTable(state: {
  practice: unknown;
  spectating: boolean;
  matchId: string;
  roomOwnerId: string;
  result: unknown;
  user: { id: string } | null;
}): boolean {
  return !state.practice && !state.spectating && !state.result && state.matchId !== '' && state.roomOwnerId !== '' && state.roomOwnerId === state.user?.id;
}
