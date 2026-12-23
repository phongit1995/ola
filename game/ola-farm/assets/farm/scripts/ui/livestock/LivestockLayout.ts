import { LIVESTOCK_LAYOUT as L, RESIDENT_CARD as C, SIDE_PORTRAIT as P } from './LivestockLayout.constants';

/** The most cards per row at this width; one fewer when that takes no more rows, so the last row is not a lone card. */
function columnsFor(width: number, least: number): number {
  const fit = Math.max(1, Math.min(L.maxColumns, Math.floor((width + L.cellGap) / (least + L.cellGap))));
  return fit > 1 && Math.ceil(L.maxColumns / (fit - 1)) === Math.ceil(L.maxColumns / fit) ? fit - 1 : fit;
}

/** Resident cards in rows: whole cards only, never cut at the side. Rows that do not fit are reached by scrolling down. */
export function livestockLayout(designWidth: number, frameWidth: number, frameHeight: number) {
  const unit = designWidth / Math.max(1, frameWidth),
    compact = frameWidth >= L.compactMinWidth && frameHeight < L.compactMaxHeight,
    wide = compact || frameWidth >= L.wideMinWidth;
  const width = Math.min(wide ? L.wideWidth : L.width, frameWidth - L.screenMargin),
    maxHeight = frameHeight - L.screenMargin,
    gap = L.cellGap,
    contentWidth = width - L.contentInset;
  const arrange = (short: boolean) => {
    const frameTop = short ? L.shortGridTop : L.gridTop,
      footerInset = short ? L.shortFooterInset : L.footerInset,
      feedHeight = short ? L.shortFeedHeight : L.feedHeight,
      usualChrome = frameTop + footerInset + L.feedOffset + feedHeight + L.sectionGap * 2,
      usualRoom = maxHeight - usualChrome,
      tallColumns = columnsFor(contentWidth, L.tallWidth),
      tallRows = Math.ceil(L.maxColumns / tallColumns),
      small = tallRows * (L.tallHeight + gap) - gap > usualRoom,
      columns = small ? columnsFor(contentWidth, L.sideWidth) : tallColumns,
      rows = Math.ceil(L.maxColumns / columns),
      rowsShown = small ? Math.max(1, Math.min(rows, Math.floor((usualRoom + gap) / (L.sideHeight + gap)))) : rows,
      topRoom = short ? Math.max(0, Math.min(L.topRoom, usualRoom - rowsShown * (L.sideHeight + gap) + gap)) : 0,
      gridTop = frameTop + topRoom,
      chrome = usualChrome + topRoom,
      room = usualRoom - topRoom,
      // One row keeps the usual dialog height; more rows take what they need.
      gridHeight =
        rowsShown === 1 ? Math.min(L.height - chrome, room) : Math.min(rowsShown * (L.tallHeight + gap) - gap, room);
    return { short, gridTop, footerInset, feedHeight, chrome, small, columns, rows, rowsShown, gridHeight };
  };
  const usual = arrange(maxHeight < L.shortHeight),
    layout = usual.rowsShown < usual.rows && !usual.short ? arrange(true) : usual;
  const { gridTop, footerInset, feedHeight, chrome, small, columns, rows, rowsShown, gridHeight } = layout,
    height = chrome + gridHeight,
    footerY = -height / 2 + footerInset,
    cellHeight = (gridHeight - (rowsShown - 1) * gap) / rowsShown;
  return {
    unit,
    width,
    height,
    compact,
    small,
    gap,
    contentWidth,
    gridTop,
    gridHeight,
    columns,
    contentHeight: rows * (cellHeight + gap) - gap,
    cellWidth: (contentWidth - (columns - 1) * gap) / columns,
    cellHeight,
    footerY,
    feedY: footerY + L.feedOffset + L.sectionGap + feedHeight / 2,
    feedHeight,
    feedSize: L.feedSize,
  };
}

/** The animal on a card with its text beside it: its size, and the middle of the room above the button. */
export function sidePortrait(cellWidth: number, cellHeight: number): { width: number; height: number; y: number } {
  const button = C.actionInset + C.actionHeight,
    room = cellHeight - button;
  return {
    width: Math.max(P.width, Math.min(P.maxWidth, cellWidth - P.text)),
    height: Math.max(P.height, Math.min(P.maxHeight, room - 12)),
    y: button / 2,
  };
}
