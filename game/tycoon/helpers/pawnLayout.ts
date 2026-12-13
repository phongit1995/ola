import { CORNER, tileCenter, tileRect } from './boardGeometry';

export interface PawnSpot {
  x: number;
  y: number;
  z: number;
  scale: number;
}

export const PAWN_SIZE = 6.6;

const CROWD_SCALE = [1, 1, 0.82, 0.7, 0.7];
const CORNER_SCALE = [1, 1, 0.8, 0.66, 0.6];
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

type Slot = [along: number, across: number];

const EDGE_SLOTS: Slot[][] = [
  [],
  [[0, 0]],
  [
    [-0.5, 0],
    [0.5, 0],
  ],
  [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0, 0.5],
  ],
  [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ],
];

function crowdScale(idx: number, count: number): number {
  const table = tileRect(idx).side === 'corner' ? CORNER_SCALE : CROWD_SCALE;
  return table[Math.min(count, table.length - 1)];
}

function crowdOffsets(idx: number, count: number, size: number): { x: number; y: number }[] {
  const side = tileRect(idx).side;
  if (side === 'corner') return Array.from({ length: count }, (_, order) => ({ x: (order - (count - 1) / 2) * size * 0.78, y: 0 }));
  const slots = EDGE_SLOTS[Math.min(count, EDGE_SLOTS.length - 1)];
  const along = size * 0.98;
  const across = size * 0.9;
  return slots.map(([a, c]) => (side === 'left' || side === 'right' ? { x: c * across, y: a * along } : { x: a * along, y: c * across }));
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
    const scale = crowdScale(tile, seats.length);
    const offsets = crowdOffsets(tile, seats.length, PAWN_SIZE * scale);
    seats.forEach((seat, order) => {
      const y = base.y + offsets[order].y;
      spots[seat] = {
        x: base.x + offsets[order].x,
        y,
        z: 10 + Math.round(y / 5) + order + (seat === turn ? 25 : 0),
        scale,
      };
    });
  });
  return spots;
}
