import { CORNER, tileCenter, tileRect } from './boardGeometry';

export interface PawnSpot {
  x: number;
  y: number;
  z: number;
}

export const PAWN_SIZE = 6.6;

const GAP_PAIR = 3;
const GAP_CROWD = 2.2;
const ROAD = CORNER + 2.6;
const FOOT_TOP = CORNER + 4;
const FOOT_BOTTOM = 100 - CORNER - 0.8;
const LIFT = PAWN_SIZE / 2;
const CORNER_DROP = -0.7;

export function pawnSpot(idx: number): { x: number; y: number } {
  const rect = tileRect(idx);
  const center = tileCenter(idx);
  switch (rect.side) {
    case 'corner':
      return { x: center.x, y: center.y + CORNER_DROP };
    case 'left':
      return { x: ROAD, y: center.y };
    case 'right':
      return { x: 100 - ROAD, y: center.y };
    case 'top':
      return { x: center.x, y: FOOT_TOP - LIFT };
    default:
      return { x: center.x, y: FOOT_BOTTOM - LIFT };
  }
}

function spreadAxis(idx: number): { x: number; y: number } {
  const side = tileRect(idx).side;
  if (side === 'left' || side === 'right') return { x: 0.35, y: 1 };
  if (side === 'corner') return { x: 1, y: 0.3 };
  return { x: 1, y: 0.25 };
}

export function pawnLayout(positions: number[], bankrupt: boolean[], turn: number): (PawnSpot | undefined)[] {
  const byTile = new Map<number, number[]>();
  positions.forEach((pos, seat) => {
    if (bankrupt[seat]) return;
    byTile.set(pos, [...(byTile.get(pos) ?? []), seat]);
  });
  const spots: (PawnSpot | undefined)[] = positions.map(() => undefined);
  byTile.forEach((seats, tile) => {
    seats.sort((a, b) => Number(a === turn) - Number(b === turn) || a - b);
    const base = pawnSpot(tile);
    const axis = spreadAxis(tile);
    const gap = seats.length === 2 ? GAP_PAIR : GAP_CROWD;
    seats.forEach((seat, order) => {
      const offset = order - (seats.length - 1) / 2;
      const y = base.y + offset * gap * axis.y;
      spots[seat] = {
        x: base.x + offset * gap * axis.x,
        y,
        z: 10 + Math.round(y / 5) + order + (seat === turn ? 25 : 0),
      };
    });
  });
  return spots;
}
