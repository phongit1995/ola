import type { TapArea, TapPoint } from './types/PlotPicking.types';

/** Beds are tapped as diamonds, pens and ponds as rectangles. */
function covers(area: TapArea, point: TapPoint, bed: boolean): boolean {
  const across = Math.abs(point.x - area.x) / (area.w / 2),
    up = Math.abs(point.y - area.y) / (area.h / 2);
  return bed ? across + up <= 1 : across <= 1 && up <= 1;
}

/**
 * The plot under a tap; `areas` run from back to front. A bed wins over a pen, whose rectangle also takes in the empty
 * grass at its corners, and between two pens the front yard wins, as holding to move already does.
 */
export function pickPlot<T extends TapArea>(
  areas: readonly T[],
  point: TapPoint,
  isBed: (id: number) => boolean,
  penGround: (id: number) => number | null
): T | undefined {
  const hits = areas.filter(area => covers(area, point, isBed(area.id))).reverse(),
    bed = hits.find(area => isBed(area.id));
  if (bed || !hits.length || penGround(hits[0].id) === null) return bed ?? hits[0];
  return hits.filter(area => penGround(area.id) !== null).sort((a, b) => penGround(a.id)! - penGround(b.id)!)[0];
}
