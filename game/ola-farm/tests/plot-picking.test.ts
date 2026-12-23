import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FARM_LAYOUT } from '../assets/farm/scripts/core/BuildingPlacement';
import { herdHitBox } from '../assets/farm/scripts/map/buildings/HerdPresentation';
import { pickPlot } from '../assets/farm/scripts/map/PlotPicking';
import type { TapArea } from '../assets/farm/scripts/map/types/PlotPicking.types';

const FIRST_PEN = 1000;
const beds: TapArea[] = FARM_LAYOUT.obstacles
  .filter(o => /^R\d/.test(o.id))
  .map((o, id) => {
    const x = o.polygon.map(p => p.x),
      y = o.polygon.map(p => p.y);
    return {
      id,
      x: (Math.min(...x) + Math.max(...x)) / 2,
      y: (Math.min(...y) + Math.max(...y)) / 2,
      w: Math.max(...x) - Math.min(...x),
      h: Math.max(...y) - Math.min(...y),
    };
  });
const pens = FARM_LAYOUT.buildings
  .filter(b => b.kind === 'pen')
  .map((b, i) => {
    const hit = herdHitBox('layer');
    return { id: FIRST_PEN + i, x: b.position.x, y: b.position.y + hit.y, w: hit.w, h: hit.h, ground: b.position.y };
  });
const isBed = (id: number): boolean => id < FIRST_PEN;
const ground = (id: number): number | null => pens.find(p => p.id === id)?.ground ?? null;
const pick = (areas: TapArea[], x: number, y: number) => pickPlot(areas, { x, y }, isBed, ground)?.id;

test('all 40 beds and 8 pens answer a tap on their middle with everything built in its default place', () => {
  assert.equal(beds.length, 40);
  assert.equal(pens.length, 8);
  for (const areas of [
    [...beds, ...pens],
    [...pens, ...beds],
  ]) {
    for (const bed of beds) {
      assert.equal(pick(areas, bed.x, bed.y), bed.id);
      for (const [u, v] of [
        [0.4, 0.4],
        [-0.4, 0.4],
        [0.4, -0.4],
        [-0.4, -0.4],
      ])
        assert.equal(pick(areas, bed.x + (u * bed.w) / 2, bed.y + (v * bed.h) / 2), bed.id);
    }
    for (const pen of pens) assert.equal(pick(areas, pen.x, pen.ground), pen.id);
  }
});

test('a bed under the rectangle of a pen in front of it still answers', () => {
  const bed = { id: 1, x: 329, y: -194, w: 196, h: 108 },
    pen = { id: FIRST_PEN + 4, x: 648, y: 21, w: 784, h: 578 };
  assert.equal(pick([bed, pen], 329, -194), 1);
  assert.equal(pick([bed, pen], 648, 21), pen.id);
  assert.equal(pick([bed, pen], 329 + 97, -194 + 53), pen.id, 'only the diamond itself belongs to the bed');
  assert.equal(pick([bed, pen], 5000, 0), undefined);
});

test('of two overlapping pens the front yard answers', () => {
  const back = pens[0],
    front = pens.find(p => p.ground < back.ground && Math.abs(p.x - back.x) < back.w)!;
  const x =
    (Math.max(back.x - back.w / 2, front.x - front.w / 2) + Math.min(back.x + back.w / 2, front.x + front.w / 2)) / 2;
  assert.equal(pick([front, back], x, front.y + front.h / 2 - 1), front.id);
  assert.equal(pick([back, front], x, front.y + front.h / 2 - 1), front.id);
});
