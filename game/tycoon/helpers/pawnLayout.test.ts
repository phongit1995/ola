import { describe, expect, it } from 'vitest';
import { CORNER, tileCenter, tileRect } from './boardGeometry';
import { cornerShift, crowdedTiles, CROWD_HOUSE_LANE, HOUSE_LANE, PAWN_SIZE, pawnLayout, pawnSpot, ROAD_WIDTH, type PawnSpot } from './pawnLayout';

const NONE_OUT = [false, false, false, false];
const EDGE_TILES = Array.from({ length: 32 }, (_, idx) => idx).filter((idx) => idx % 8 !== 0);
const CORNER_TILES = [0, 8, 16, 24];
const BESIDE_CORNER = new Set(EDGE_TILES.filter((idx) => idx % 8 === 1 || idx % 8 === 7));

function laneSpan(tile: number, spot: PawnSpot): { near: number; far: number; from: number; to: number } {
  const rect = tileRect(tile);
  const half = (PAWN_SIZE * spot.scale) / 2;
  const vertical = rect.side === 'left' || rect.side === 'right';
  const raw = vertical ? spot.x : spot.y;
  const depth = rect.side === 'left' || rect.side === 'top' ? raw - CORNER : 100 - CORNER - raw;
  const along = vertical ? spot.y - rect.y : spot.x - rect.x;
  return { near: depth - half, far: depth + half, from: along - half, to: along + half };
}

function standing(tile: number, count: number): PawnSpot[] {
  return pawnLayout(Array(count).fill(tile), NONE_OUT.slice(0, count), 0) as PawnSpot[];
}

function expectApart(spots: PawnSpot[]): void {
  spots.forEach((a, i) =>
    spots.slice(i + 1).forEach((b) => {
      expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(PAWN_SIZE * a.scale - 0.01);
    }),
  );
}

describe('tileRect', () => {
  it('đặt 4 góc theo chiều đi của bàn', () => {
    expect(tileRect(0)).toMatchObject({ x: 0, y: 85, side: 'corner' });
    expect(tileRect(8)).toMatchObject({ x: 0, y: 0, side: 'corner' });
    expect(tileRect(16)).toMatchObject({ x: 85, y: 0, side: 'corner' });
    expect(tileRect(24)).toMatchObject({ x: 85, y: 85, side: 'corner' });
  });
});

describe('pawnLayout', () => {
  it('1 hoặc 2 quân ở mọi ô cạnh đứng trong làn quân, không chạm làn nhà, không lấn khung giữa hay ô bên cạnh', () => {
    EDGE_TILES.forEach((tile) => {
      const rect = tileRect(tile);
      const length = Math.min(rect.w, rect.h);
      (BESIDE_CORNER.has(tile) ? [1] : [1, 2]).forEach((count) =>
        standing(tile, count).forEach((spot) => {
          const span = laneSpan(tile, spot);
          expect(span.near).toBeGreaterThanOrEqual(HOUSE_LANE);
          expect(span.far).toBeLessThanOrEqual(ROAD_WIDTH);
          expect(span.from).toBeGreaterThanOrEqual(-0.6);
          expect(span.to).toBeLessThanOrEqual(length + 0.6);
        }),
      );
    });
  });

  it('hai ô kề nhau qua góc: nhà, quân của ô này không đè nhà, quân của ô kia', () => {
    const HOUSE = { along: 5.4, depth: HOUSE_LANE };
    const houseBox = (tile: number) => {
      const rect = tileRect(tile);
      const center = tileCenter(tile);
      const vertical = rect.side === 'left' || rect.side === 'right';
      const mid = (vertical ? center.y : center.x) + cornerShift(tile);
      const from = rect.side === 'left' || rect.side === 'top' ? CORNER : 100 - CORNER - HOUSE.depth;
      const deep = [from, from + HOUSE.depth];
      const wide = [mid - HOUSE.along / 2, mid + HOUSE.along / 2];
      return vertical ? { x: deep, y: wide } : { x: wide, y: deep };
    };
    const pawnBox = (spot: PawnSpot) => {
      const half = (PAWN_SIZE * spot.scale) / 2;
      return { x: [spot.x - half, spot.x + half], y: [spot.y - half, spot.y + half] };
    };
    type Box = ReturnType<typeof pawnBox>;
    const overlap = (a: Box, b: Box) => Math.min(a.x[1], b.x[1]) - Math.max(a.x[0], b.x[0]) > 0.15 && Math.min(a.y[1], b.y[1]) - Math.max(a.y[0], b.y[0]) > 0.15;
    [7, 15, 23, 31].forEach((before) => {
      const after = (before + 2) % 32;
      expect(overlap(houseBox(before), houseBox(after))).toBe(false);
      expect(overlap(pawnBox(standing(before, 1)[0]), houseBox(after))).toBe(false);
      expect(overlap(pawnBox(standing(after, 1)[0]), houseBox(before))).toBe(false);
      const both = pawnLayout([before, after], [false, false], 0) as PawnSpot[];
      expect(overlap(pawnBox(both[0]), pawnBox(both[1]))).toBe(false);
      expect(crowdedTiles([before, after], [false, false])).toEqual(new Set([before, after]));
    });
  });

  it('hai ô qua góc chứa 2, 3 hoặc 4 quân: không quân nào đè nhau, đè dấu cấp nhà hay lấn khung giữa', () => {
    const SPLITS = [[2, 0], [0, 2], [2, 1], [1, 2], [2, 2], [3, 0], [0, 3], [3, 1], [1, 3], [4, 0], [0, 4]];
    [7, 15, 23, 31].forEach((before) => {
      const after = (before + 2) % 32;
      SPLITS.forEach(([a, b]) => {
        const positions = [...Array<number>(a).fill(before), ...Array<number>(b).fill(after)];
        const alive = positions.map(() => false);
        const spots = pawnLayout(positions, alive, 0) as PawnSpot[];
        const note = `${a} quân ô ${before}, ${b} quân ô ${after}`;
        spots.forEach((spot, i) => {
          const half = (PAWN_SIZE * spot.scale) / 2;
          [spot.x, spot.y].forEach((v) => {
            const depth = Math.min(v, 100 - v) - CORNER;
            expect(depth - half, note).toBeGreaterThanOrEqual(CROWD_HOUSE_LANE - 0.01);
            expect(depth + half, note).toBeLessThanOrEqual(ROAD_WIDTH + 0.01);
          });
          spots.slice(i + 1).forEach((other) => {
            expect(Math.max(Math.abs(spot.x - other.x), Math.abs(spot.y - other.y)), note).toBeGreaterThanOrEqual(PAWN_SIZE * spot.scale - 0.01);
          });
        });
        expect(crowdedTiles(positions, alive), note).toEqual(new Set([before, after]));
        positions.forEach((tile, seat) => expect(spots[seat].toward, note).toBe(tileRect(tile).side));
      });
    });
  });

  it('2 quân ở ô sát góc không đè 2 quân ở ô kế tiếp trên cùng cạnh', () => {
    [7, 9, 15, 17, 23, 25, 31, 1].forEach((tile) => {
      const next = tile % 8 === 7 ? tile - 1 : tile + 1;
      const spots = pawnLayout([tile, tile, next, next], NONE_OUT, 0) as PawnSpot[];
      spots.slice(0, 2).forEach((a) =>
        spots.slice(2).forEach((b) => {
          const room = (PAWN_SIZE * (a.scale + b.scale)) / 2;
          expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), `${tile} và ${next}`).toBeGreaterThanOrEqual(room - 0.05);
        }),
      );
    });
  });

  it('mọi cách đặt 2 đến 4 quân quanh bốn góc: không quân nào đè quân khác', () => {
    const problems: string[] = [];
    CORNER_TILES.forEach((corner) => {
      const around = [-3, -2, -1, 0, 1, 2, 3].map((step) => (corner + step + 32) % 32);
      const place = (positions: number[]) => {
        if (positions.length >= 2) {
          const spots = pawnLayout(positions, positions.map(() => false), 0) as PawnSpot[];
          spots.forEach((a, i) =>
            spots.slice(i + 1).forEach((b) => {
              const room = (PAWN_SIZE * (a.scale + b.scale)) / 2;
              if (Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) < room - 0.6) problems.push(positions.join(','));
            }),
          );
        }
        if (positions.length < 4) around.forEach((tile) => place([...positions, tile]));
      };
      place([]);
    });
    expect([...new Set(problems)]).toEqual([]);
  });

  it('3 hoặc 4 quân ở ô cạnh không sát góc xếp 2 hàng, chừa chỗ cho dấu cấp nhà, không lấn ra ngoài', () => {
    EDGE_TILES.filter((tile) => !BESIDE_CORNER.has(tile)).forEach((tile) => {
      const rect = tileRect(tile);
      const length = Math.min(rect.w, rect.h);
      [3, 4].forEach((count) => {
        const spots = standing(tile, count);
        expectApart(spots);
        spots.forEach((spot) => {
          const span = laneSpan(tile, spot);
          expect(span.near).toBeGreaterThanOrEqual(CROWD_HOUSE_LANE);
          expect(span.far).toBeLessThanOrEqual(ROAD_WIDTH);
          expect(span.from).toBeGreaterThanOrEqual(0);
          expect(span.to).toBeLessThanOrEqual(length);
        });
      });
    });
  });

  it('2 quân đứng cạnh nhau không đè lên nhau', () => {
    [...EDGE_TILES, ...CORNER_TILES].forEach((tile) => expectApart(standing(tile, 2)));
  });

  it('quân ở ô góc nằm gọn trong ô, khi đông vẫn chừa tên ô', () => {
    CORNER_TILES.forEach((tile) => {
      const rect = tileRect(tile);
      [1, 2, 3, 4].forEach((count) => {
        const spots = standing(tile, count);
        expectApart(spots);
        spots.forEach((spot) => {
          const half = (PAWN_SIZE * spot.scale) / 2;
          expect(spot.x - half).toBeGreaterThanOrEqual(rect.x);
          expect(spot.x + half).toBeLessThanOrEqual(rect.x + rect.w);
          expect(spot.y - half).toBeGreaterThanOrEqual(rect.y + 3.5);
          expect(spot.y + half).toBeLessThanOrEqual(rect.y + rect.h);
        });
      });
    });
  });

  it('quân đứng một mình ở góc nằm giữa ô góc', () => {
    expect(standing(8, 1)[0]).toMatchObject(tileCenter(8));
  });

  it('đổi lượt không làm quân chung ô đổi chỗ, chỉ đưa quân tới lượt lên trên', () => {
    const before = pawnLayout([20, 20, 20, 20], NONE_OUT, 0);
    const after = pawnLayout([20, 20, 20, 20], NONE_OUT, 2);
    expect(after.map((spot) => [spot!.x, spot!.y])).toEqual(before.map((spot) => [spot!.x, spot!.y]));
    expect(after[2]!.z).toBe(Math.max(...after.map((spot) => spot!.z)));
  });

  it('bỏ qua quân đã phá sản', () => {
    const spots = pawnLayout([4, 4], [true, false], 1);
    expect(spots[0]).toBeUndefined();
    expect(spots[1]).toMatchObject(pawnSpot(4));
  });
});
