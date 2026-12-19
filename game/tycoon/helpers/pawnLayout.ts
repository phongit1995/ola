import { BOARD_SIZE, SIDE_TILES } from '../logic/constants';
import { CORNER, tileCenter, tileRect, type Side } from './boardGeometry';

export interface PawnSpot {
  x: number;
  y: number;
  z: number;
  scale: number;
  toward?: Side;
}

export const PAWN_SIZE = 5.8;
export const CROWD = 3;
export const HOUSE_LANE = 4.8;
export const CROWD_HOUSE_LANE = 2.8;
export const ROAD_WIDTH = 11.4;

const EDGE_SCALE = [1, 1, 0.8, 0.72, 0.72];
const CORNER_SCALE = [1, 1, 0.92, 0.78, 0.78];
const LANE = 8;
const CROWD_LANE = 7;
const CORNER_CROWD_DROP = 1.5;
const CORNER_SHIFT = 2.6;
const PAIR_LANE = 5.2;
const PAIR_SHIFT = 4.8;
const PAIR_SCALE = 0.8;
const CELL_SCALE = 0.62;
const CELL = PAWN_SIZE * CELL_SCALE;

type Slot = [along: number, across: number];

const SLOTS: Slot[][] = [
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

function awayFromCorner(idx: number): -1 | 0 | 1 {
  const step = idx % SIDE_TILES;
  if (step !== 1 && step !== SIDE_TILES - 1) return 0;
  const rect = tileRect(idx);
  const start = rect.side === 'left' || rect.side === 'right' ? rect.y : rect.x;
  return start < 50 ? 1 : -1;
}

export function cornerShift(idx: number): number {
  return awayFromCorner(idx) * CORNER_SHIFT;
}

function cornerPartner(idx: number): number | null {
  const step = idx % SIDE_TILES;
  if (step === SIDE_TILES - 1) return (idx + 2) % BOARD_SIZE;
  return step === 1 ? (idx - 2 + BOARD_SIZE) % BOARD_SIZE : null;
}

function laneSpot(idx: number, lane: number, along = 0): { x: number; y: number } {
  const rect = tileRect(idx);
  const center = tileCenter(idx);
  switch (rect.side) {
    case 'corner':
      return center;
    case 'left':
      return { x: CORNER + lane, y: center.y + along };
    case 'right':
      return { x: 100 - CORNER - lane, y: center.y + along };
    case 'top':
      return { x: center.x + along, y: CORNER + lane };
    default:
      return { x: center.x + along, y: 100 - CORNER - lane };
  }
}

export function pawnSpot(idx: number): { x: number; y: number } {
  return laneSpot(idx, LANE);
}

function groupSpot(idx: number, count: number): { x: number; y: number } {
  if (count < CROWD) return laneSpot(idx, LANE, count === 1 ? cornerShift(idx) : 0);
  if (tileRect(idx).side !== 'corner') return laneSpot(idx, CROWD_LANE);
  const center = tileCenter(idx);
  return { x: center.x, y: center.y + CORNER_CROWD_DROP };
}

function groupScale(idx: number, count: number): number {
  const table = tileRect(idx).side === 'corner' ? CORNER_SCALE : EDGE_SCALE;
  return table[Math.min(count, table.length - 1)];
}

function groupOffsets(idx: number, count: number, size: number): { x: number; y: number }[] {
  const { side } = tileRect(idx);
  const vertical = side === 'left' || side === 'right';
  return SLOTS[Math.min(count, SLOTS.length - 1)].map(([along, across]) => (vertical ? { x: across * size, y: along * size } : { x: along * size, y: across * size }));
}

function seatsByTile(positions: number[], bankrupt: boolean[]): Map<number, number[]> {
  const byTile = new Map<number, number[]>();
  positions.forEach((pos, seat) => {
    if (bankrupt[seat]) return;
    byTile.set(pos, [...(byTile.get(pos) ?? []), seat]);
  });
  return byTile;
}

function countsAroundCorner(byTile: Map<number, number[]>, tile: number): { own: number; across: number } {
  const partner = cornerPartner(tile);
  return { own: byTile.get(tile)?.length ?? 0, across: partner == null ? 0 : (byTile.get(partner)?.length ?? 0) };
}

function besideGroup(byTile: Map<number, number[]>, tile: number): boolean {
  const partner = cornerPartner(tile);
  if (partner == null) return false;
  const before = tile % SIDE_TILES === SIDE_TILES - 1 ? tile : partner;
  const after = before === tile ? partner : tile;
  return [before - 1, (after + 1) % BOARD_SIZE].some((next) => (byTile.get(next)?.length ?? 0) >= 2);
}

function sharesCorner(byTile: Map<number, number[]>, tile: number): boolean {
  const { own, across } = countsAroundCorner(byTile, tile);
  return own === 1 && across === 1 && !besideGroup(byTile, tile);
}

function packsCorner(byTile: Map<number, number[]>, tile: number): boolean {
  const { own, across } = countsAroundCorner(byTile, tile);
  return cornerPartner(tile) != null && (Math.max(own, across) >= 2 || (own === 1 && across === 1 && besideGroup(byTile, tile)));
}

function cornerCells(own: number, across: number, before: boolean): Slot[] {
  const ownWall: Slot = [1, 0];
  const corner: Slot = [0, 0];
  const deep: Slot = [1, 1];
  const otherWall: Slot = [0, 1];
  if (own === 1) return [ownWall];
  if (own === 2 && across === 2) return before ? [corner, ownWall] : [ownWall, deep];
  return [corner, ownWall, deep, otherWall].slice(0, own);
}

function cellSpot(tile: number, [along, across]: Slot): { x: number; y: number } {
  const { side } = tileRect(tile);
  const reach = (cell: number) => CROWD_HOUSE_LANE + CELL * (cell + 0.5);
  const fromCorner = awayFromCorner(tile) > 0 ? CORNER + reach(along) : 100 - CORNER - reach(along);
  const fromWall = side === 'left' || side === 'top' ? CORNER + reach(across) : 100 - CORNER - reach(across);
  return side === 'left' || side === 'right' ? { x: fromWall, y: fromCorner } : { x: fromCorner, y: fromWall };
}

export function crowdedTiles(positions: number[], bankrupt: boolean[]): Set<number> {
  const byTile = seatsByTile(positions, bankrupt);
  const crowded = new Set<number>();
  byTile.forEach((seats, tile) => {
    const packed = packsCorner(byTile, tile);
    if (seats.length >= CROWD || packed || sharesCorner(byTile, tile)) crowded.add(tile);
    const partner = cornerPartner(tile);
    if (packed && partner != null) crowded.add(partner);
  });
  return crowded;
}

export function pawnLayout(positions: number[], bankrupt: boolean[], turn: number): (PawnSpot | undefined)[] {
  const byTile = seatsByTile(positions, bankrupt);
  const spots: (PawnSpot | undefined)[] = positions.map(() => undefined);
  byTile.forEach((seats, tile) => {
    if (packsCorner(byTile, tile)) {
      const { own, across } = countsAroundCorner(byTile, tile);
      const cells = cornerCells(own, across, tile % SIDE_TILES === SIDE_TILES - 1);
      seats.forEach((seat, order) => {
        const { x, y } = cellSpot(tile, cells[Math.min(order, cells.length - 1)]);
        spots[seat] = { x, y, z: 10 + Math.round(y / 5) + order + (seat === turn ? 25 : 0), scale: CELL_SCALE, toward: tileRect(tile).side };
      });
      return;
    }
    const paired = sharesCorner(byTile, tile);
    const base = paired ? laneSpot(tile, PAIR_LANE, awayFromCorner(tile) * PAIR_SHIFT) : groupSpot(tile, seats.length);
    const scale = paired ? PAIR_SCALE : groupScale(tile, seats.length);
    const offsets = groupOffsets(tile, seats.length, PAWN_SIZE * scale);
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
