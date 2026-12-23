import { FACTORY_LAYOUT, QUEUE_BOOST, QUEUE_GRID, QUEUE_ROW_TOP } from './FactoryLayout.constants';
import type { QueueGrid } from './FactoryLayout.types';

/** Shared CSS geometry keeps the host frame and the production content in the same coordinate system. */
export function factoryLayout(designWidth: number, frameWidth: number, frameHeight: number) {
  const unit = designWidth / Math.max(1, frameWidth);
  const minWidth =
    frameHeight < FACTORY_LAYOUT.shortHeight ? FACTORY_LAYOUT.shortMinWidth : FACTORY_LAYOUT.splitMinWidth;
  const split = frameWidth >= minWidth && frameHeight < FACTORY_LAYOUT.splitMaxHeight;
  const width = Math.min(
    split ? FACTORY_LAYOUT.splitWidth : FACTORY_LAYOUT.width,
    frameWidth - FACTORY_LAYOUT.screenMargin
  );
  const height = Math.min(
    split
      ? FACTORY_LAYOUT.splitHeight
      : width < FACTORY_LAYOUT.tallMaxWidth
        ? FACTORY_LAYOUT.tallHeight
        : FACTORY_LAYOUT.height,
    frameHeight - FACTORY_LAYOUT.screenMargin
  );
  return {
    unit,
    split,
    width,
    height,
    padding: FACTORY_LAYOUT.padding,
    footerBottom: FACTORY_LAYOUT.footerBottom,
  };
}

/**
 * Queue slots in rows. Sizes come from the fullest queue, so nothing changes size while jobs come and go; a row is
 * taller only while it holds a job, which has a finish-now button at the foot of its card.
 */
export function queueGrid(split: boolean, width: number, height: number, slots: number, jobSlots: number[]): QueueGrid {
  const {
      minSlot,
      maxSlot,
      wrappedMaxSlot,
      cardMaxWidth,
      splitCardMaxWidth,
      gap,
      maxSlots,
      recipeHeight,
      sectionGap,
      footerGap,
    } = QUEUE_GRID,
    footerTop = FACTORY_LAYOUT.footerBottom + 44,
    room = split ? width - FACTORY_LAYOUT.columnGap - FACTORY_LAYOUT.recipeWidth : width,
    fit = Math.max(1, Math.min(split ? FACTORY_LAYOUT.splitColumns : maxSlots, Math.floor(room / (minSlot + gap)))),
    fullRows = Math.ceil(maxSlots / fit),
    // As many rows with fewer columns fill better: three and three rather than four and two.
    columns = Math.ceil(maxSlots / fullRows);
  const available = height - QUEUE_ROW_TOP - footerTop - (split ? footerGap : sectionGap + recipeHeight + footerGap),
    tightest = fullRows * (minSlot + QUEUE_BOOST.full.inset + QUEUE_BOOST.full.height + gap) - gap,
    boost = tightest <= available ? QUEUE_BOOST.full : QUEUE_BOOST.tight,
    boostRoom = boost.inset + boost.height,
    slotWidth = Math.max(
      minSlot,
      Math.floor(Math.min(split ? splitCardMaxWidth : fullRows > 1 ? cardMaxWidth : maxSlot, room / columns - gap))
    ),
    slot = Math.max(
      minSlot,
      Math.min(
        slotWidth,
        fullRows > 1 ? wrappedMaxSlot : maxSlot,
        Math.floor((available - (fullRows - 1) * gap) / fullRows - boostRoom)
      )
    );
  const rows = Array.from({ length: Math.ceil(slots / columns) }, (_, row) =>
      jobSlots.some(index => Math.floor(index / columns) === row) ? slot + boostRoom : slot
    ),
    tops = rows.map((_, row) => rows.slice(0, row).reduce((sum, rowHeight) => sum + rowHeight + gap, 0)),
    contentHeight = rows.reduce((sum, rowHeight) => sum + rowHeight + gap, -gap),
    gridWidth = columns * (slotWidth + gap),
    // A window too low for every row stops at the edge of a row, never across one.
    shown = rows.reduce((sum, rowHeight, row) => (tops[row] + rowHeight <= available ? tops[row] + rowHeight : sum), 0);
  return {
    columns,
    slot,
    slotWidth,
    boost,
    tops,
    rowHeights: rows,
    contentHeight,
    width: split ? gridWidth : width,
    left: split ? 0 : (width - gridWidth) / 2,
    height: Math.max(rows[0] ?? 0, shown),
  };
}
