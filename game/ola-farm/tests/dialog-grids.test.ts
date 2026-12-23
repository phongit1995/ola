import assert from 'node:assert/strict';
import test from 'node:test';
import { factoryLayout, queueGrid } from '../assets/farm/scripts/ui/production/FactoryLayout';
import { FACTORY_LAYOUT, QUEUE_GRID } from '../assets/farm/scripts/ui/production/FactoryLayout.constants';
import { livestockLayout } from '../assets/farm/scripts/ui/livestock/LivestockLayout';
import { LIVESTOCK_LAYOUT } from '../assets/farm/scripts/ui/livestock/LivestockLayout.constants';

const WINDOWS = [
  [320, 568],
  [330, 390],
  [360, 320],
  [360, 640],
  [390, 844],
  [452, 320],
  [480, 320],
  [540, 320],
  [667, 375],
  [800, 444],
  [844, 390],
  [820, 1180],
  [1440, 900],
] as const;

test('the production queue wraps inside its column and always leaves the recipe room', () => {
  for (const [w, h] of WINDOWS) {
    const layout = factoryLayout(w, w, h),
      inner = layout.width - layout.padding * 2;
    for (const jobs of [0, 1, 3, 5]) {
      const at = `${w}x${h}, ${jobs} jobs`,
        grid = queueGrid(
          layout.split,
          inner,
          layout.height,
          6,
          [...Array(jobs).keys()].map(i => i + 1)
        );
      assert.ok(
        grid.columns * (grid.slotWidth + QUEUE_GRID.gap) <= grid.width + 0.01,
        at + ': a slot crosses the side'
      );
      assert.equal(grid.tops.length, Math.ceil(6 / grid.columns), at);
      assert.ok(grid.slot >= QUEUE_GRID.minSlot, at);
      assert.ok(
        grid.tops.some((top, row) => Math.abs(top + grid.rowHeights[row] - grid.height) < 0.01),
        at + ': a queue row is cut'
      );
      const recipeWidth = layout.split ? inner - grid.width - FACTORY_LAYOUT.columnGap : inner,
        recipeHeight = layout.split
          ? layout.height - 62 - layout.footerBottom - 54
          : layout.height - 60 - grid.height - QUEUE_GRID.sectionGap - layout.footerBottom - 54;
      assert.ok(recipeWidth >= 180, `${at}: recipe is ${recipeWidth} wide`);
      assert.ok(recipeHeight >= 90, `${at}: recipe is ${recipeHeight} high`);
    }
  }
});

test('a wrapped queue fills its rows evenly', () => {
  for (const [w, h] of WINDOWS) {
    const layout = factoryLayout(w, w, h),
      { columns } = queueGrid(layout.split, layout.width - layout.padding * 2, layout.height, 6, []),
      rows = Math.ceil(6 / columns);
    assert.equal(columns, Math.ceil(6 / rows), `${w}x${h}: ${columns} columns for ${rows} rows`);
  }
});

test('queue slots keep their size while jobs come and go', () => {
  for (const [w, h] of WINDOWS) {
    const layout = factoryLayout(w, w, h),
      sizes = [[], [0], [0, 1, 2, 3, 4]].map(
        jobs => queueGrid(layout.split, layout.width - layout.padding * 2, layout.height, 5, jobs).slot
      );
    assert.equal(new Set(sizes).size, 1, `${w}x${h}`);
  }
});

test('a pen shows whole cards only and every slot is reachable', () => {
  for (const [w, h] of WINDOWS) {
    const at = `${w}x${h}`,
      layout = livestockLayout(w, w, h),
      { columns, cellWidth, cellHeight, gap } = layout,
      rows = Math.ceil(LIVESTOCK_LAYOUT.maxColumns / columns),
      shown = (layout.gridHeight + gap) / (cellHeight + gap);
    assert.ok(layout.height <= h - LIVESTOCK_LAYOUT.screenMargin + 0.01, at + ': taller than the window');
    assert.ok(Math.abs(columns * (cellWidth + gap) - gap - layout.contentWidth) < 0.01, at + ': cut at the side');
    assert.ok(Math.abs(shown - Math.round(shown)) < 0.01, at + ': a row is cut');
    assert.ok(Math.abs(rows * (cellHeight + gap) - gap - layout.contentHeight) < 0.01, at);
  }
});
