import { BOARD, tilesOfGroup } from '../logic/board';
import { FESTIVAL_MULTIPLIER, LEVEL_NAMES, STATION_RENT } from '../logic/constants';
import type { TileState } from '../logic/types';
import { tileRect, type Side } from './boardGeometry';

export const TILE_SHORT_NAME: Record<number, string> = {
  5: 'Ban Mê',
  12: 'Thuế',
  31: 'TP. HCM',
};

export function shortName(idx: number): string {
  return TILE_SHORT_NAME[idx] ?? BOARD[idx]?.name ?? '';
}

const STATION_SIDE: Partial<Record<Side, string>> = { left: 'cạnh trái', top: 'cạnh trên', right: 'cạnh phải', bottom: 'cạnh dưới' };

export function placeName(idx: number): string {
  const tile = BOARD[idx];
  return tile.kind === 'station' ? `${tile.name} ${STATION_SIDE[tileRect(idx).side] ?? ''}`.trim() : tile.name;
}

export function levelLabel(level: number): string {
  return level <= 0 ? LEVEL_NAMES[0] : `Cấp ${level} · ${LEVEL_NAMES[level] ?? ''}`;
}

function ownedInGroup(tiles: TileState[], seat: number, group: string): number {
  return tilesOfGroup(group).filter((idx) => tiles[idx]?.owner === seat).length;
}

export function rentLabel(tiles: TileState[], idx: number, festival = -1): string {
  const tile = BOARD[idx];
  const state = tiles[idx];
  if (!state || state.owner < 0) return '';
  switch (tile.kind) {
    case 'street': {
      const rent = tile.rent?.[state.houses] ?? 0;
      const full = state.houses === 0 && tile.group ? ownedInGroup(tiles, state.owner, tile.group) === tilesOfGroup(tile.group).length : false;
      const base = full ? rent * 2 : rent;
      return (festival === idx ? base * FESTIVAL_MULTIPLIER : base).toLocaleString('vi-VN');
    }
    case 'station':
      return String(STATION_RENT[ownedInGroup(tiles, state.owner, 'station')] ?? 0);
    default:
      return '';
  }
}

export function groupProgress(tiles: TileState[], seat: number, idx: number): { owned: number; total: number } | null {
  const group = BOARD[idx]?.group;
  if (!group) return null;
  return { owned: ownedInGroup(tiles, seat, group), total: tilesOfGroup(group).length };
}

export function baseRentText(idx: number): string {
  const tile = BOARD[idx];
  if (tile.kind === 'station') return `${STATION_RENT[1]} tr`;
  return `${tile.rent?.[0] ?? 0} tr`;
}
