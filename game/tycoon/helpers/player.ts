export { avatarIconUrl } from '../../src/sdk/avatar';

export const SEAT_COLORS = ['#F2B807', '#2F9BD6', '#4BA653', '#8E5BD9'] as const;
export const SEAT_SOFT_COLORS = ['#FBE08A', '#AEDBF5', '#BDE9AE', '#D3BDF3'] as const;
export const SEAT_TINTS = ['#FFF3C4', '#D8EEFA', '#DDF4D5', '#E9DEF9'] as const;
export const SEAT_TEXT_COLORS = ['#946A00', '#1C7DB5', '#2A7A18', '#7A45C9'] as const;
export const SEAT_PILLS = ['#F2B807', '#2F9BD6', '#2A7F18', '#7A45C9'] as const;
export const SEAT_INKS = ['#1F2A44', '#1F2A44', '#FFFFFF', '#FFFFFF'] as const;
export const SEAT_SHAPES = ['circle', 'diamond', 'triangle', 'square'] as const;
export const SEAT_LABELS = ['Vàng', 'Xanh dương', 'Xanh lá', 'Tím'] as const;

export function seatColor(seat: number): string {
  return SEAT_COLORS[seat] ?? SEAT_COLORS[0];
}

export function seatTextColor(seat: number): string {
  return SEAT_TEXT_COLORS[seat] ?? SEAT_TEXT_COLORS[0];
}

export const BOT_LEVEL_LABEL = { easy: 'Dễ', normal: 'Thường', hard: 'Khó' } as const;

export function outLabel(row: { bankrupt: boolean; quit: boolean }): string | null {
  if (row.quit) return 'Bỏ cuộc';
  if (row.bankrupt) return 'Phá sản';
  return null;
}

export function resultTitle(place: number, out: string | null): string {
  if (place === 1) return 'Tỷ phú số 1!';
  return out ?? `Hạng ${place}`;
}

export function placeLabel(place: number, playerCount: number): string {
  if (place === 1) return 'Tỷ phú số 1';
  if (place === playerCount) return 'Hạng cuối';
  return `Hạng ${place}`;
}
