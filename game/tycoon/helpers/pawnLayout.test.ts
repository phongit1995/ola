import { describe, expect, it } from 'vitest';
import { CORNER, tileCenter, tileRect } from './boardGeometry';
import { PAWN_SIZE, pawnLayout, pawnSpot } from './pawnLayout';

describe('tileRect', () => {
  it('đặt 4 góc theo chiều đi của bàn', () => {
    expect(tileRect(0)).toMatchObject({ x: 0, y: 86.4, side: 'corner' });
    expect(tileRect(8)).toMatchObject({ x: 0, y: 0, side: 'corner' });
    expect(tileRect(16)).toMatchObject({ x: 86.4, y: 0, side: 'corner' });
    expect(tileRect(24)).toMatchObject({ x: 86.4, y: 86.4, side: 'corner' });
  });
});

describe('pawnLayout', () => {
  const noneOut = [false, false, false, false];

  it('quân đứng trên đường chạy trước cửa ô, không đè tên và giá', () => {
    const spots = pawnLayout([3, 5, 12, 28], noneOut, 0);
    expect(spots[1]).toMatchObject(pawnSpot(5));
    expect(spots[1]!.x).toBeGreaterThan(CORNER);
    expect(spots[1]!.y).toBeCloseTo(tileCenter(5).y);
    expect(spots[2]!.x).toBeCloseTo(tileCenter(12).x);
    expect(spots[2]!.y + PAWN_SIZE / 2).toBeGreaterThan(CORNER);
    expect(spots[3]!.y + PAWN_SIZE / 2).toBeLessThan(tileRect(28).y);
  });

  it('nhiều quân ở ô cạnh thì thu nhỏ, xếp 2x2 trên đường, không quân nào che quân nào, người tới lượt nằm trên cùng', () => {
    const spots = pawnLayout([20, 20, 20, 20], noneOut, 2);
    const size = PAWN_SIZE * spots[0]!.scale;
    expect(spots[0]!.scale).toBeLessThan(1);
    spots.forEach((a, i) =>
      spots.slice(i + 1).forEach((b) => {
        expect(Math.max(Math.abs(a!.x - b!.x), Math.abs(a!.y - b!.y))).toBeGreaterThanOrEqual(size * 0.85);
      }),
    );
    const ys = spots.map((spot) => spot!.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(tileRect(20).h);
    expect(ys.reduce((sum, y) => sum + y, 0) / 4).toBeCloseTo(pawnSpot(20).y);
    expect(spots[2]!.z).toBe(Math.max(...spots.map((spot) => spot!.z)));
  });

  it('nhiều quân ở ô góc xếp một hàng gọn trong ô, chừa tên và chữ dưới', () => {
    const spots = pawnLayout([8, 8, 8, 8], noneOut, 0);
    const rect = tileRect(8);
    const size = PAWN_SIZE * spots[0]!.scale;
    spots.forEach((spot) => {
      expect(spot!.y).toBeCloseTo(pawnSpot(8).y);
      expect(spot!.x - size / 2).toBeGreaterThanOrEqual(rect.x - 0.5);
      expect(spot!.x + size / 2).toBeLessThanOrEqual(rect.x + rect.w + 0.5);
    });
    expect(size).toBeLessThan(CORNER / 3);
  });

  it('quân ở ô góc đứng giữa ô góc', () => {
    const spots = pawnLayout([0, 8, 7, 9], noneOut, 0);
    expect(spots[0]!.x).toBeCloseTo(tileCenter(0).x);
    expect(spots[1]).toMatchObject(pawnSpot(8));
    expect(Math.abs(spots[1]!.y - tileCenter(8).y)).toBeLessThan(1);
  });

  it('bỏ qua quân đã phá sản', () => {
    const spots = pawnLayout([4, 4], [true, false], 1);
    expect(spots[0]).toBeUndefined();
    expect(spots[1]).toMatchObject(pawnSpot(4));
  });
});
