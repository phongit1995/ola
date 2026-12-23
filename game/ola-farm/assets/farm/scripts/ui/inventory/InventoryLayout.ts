import { FORM_HEIGHT, INVENTORY_LAYOUT, QUICK_SALE, SALE_ROW, SHORT_SALE } from './InventoryLayout.constants';

/**
 * Warehouse window in CSS pixels, sized like the factory: a wider split window on short landscape screens,
 * the same inner padding, and footer buttons inset from the border.
 */
export function inventoryLayout(
  designWidth: number,
  frameWidth: number,
  frameHeight: number,
  most: number = INVENTORY_LAYOUT.height
) {
  const L = INVENTORY_LAYOUT,
    unit = designWidth / Math.max(1, frameWidth),
    split = frameWidth >= L.splitMinWidth && frameHeight < L.splitMaxHeight;
  const width = Math.min(split ? L.splitWidth : L.width, frameWidth - L.screenMargin),
    height = Math.min(most, frameHeight - L.screenMargin),
    short = height < L.shortHeight;
  const contentWidth = width - L.padding * 2,
    columns = Math.max(L.minColumns, Math.min(L.maxColumns, Math.round(contentWidth / L.preferredCellWidth)));
  const footerHeight = short ? L.shortFooterHeight : L.footerHeight,
    // A short window gives the summary line to the list.
    lift = short ? L.tabsTop - L.shortTabsTop : 0,
    gridTop = height / 2 - L.gridTop + lift,
    gridBottom = -height / 2 + footerHeight,
    buttonY = -height / 2 + L.footerBottom + L.buttonHeight / 2;
  return {
    unit,
    width,
    height,
    short,
    contentWidth,
    /** Footer buttons keep a gap from the frame border on both sides. */
    buttonWidth: contentWidth - L.buttonInset * 2,
    columns,
    cellWidth: contentWidth / columns,
    /** Whole rows only: the last one never ends in the middle of a name. */
    rowHeight:
      (gridTop - gridBottom) /
      Math.max(
        1,
        short ? Math.floor((gridTop - gridBottom) / L.minRowHeight) : Math.round((gridTop - gridBottom) / L.rowHeight)
      ),
    summaryY: height / 2 - L.summaryTop,
    tabsY: height / 2 - L.tabsTop + lift,
    tabHeight: L.tabHeight,
    gridY: (gridTop + gridBottom) / 2,
    gridHeight: gridTop - gridBottom,
    hintY: buttonY + L.hintOffset,
    buttonY,
    buttonHeight: L.buttonHeight,
  };
}

/**
 * The quick-sale list: how many cards share a row, how high a row is, and where the list starts. A narrow phone gets
 * one wide card per row with its buttons below; a short window has them on one line where they fit.
 */
export function quickSaleList(contentWidth: number, short: boolean) {
  const Q = QUICK_SALE,
    flat = short && contentWidth >= Q.rowMinWidth,
    columns = flat ? 1 : contentWidth >= 600 ? 3 : contentWidth >= 400 ? 2 : 1,
    tabsTop = short ? Q.shortTabsTop : Q.tabsTop;
  return {
    flat,
    columns,
    row: flat ? Q.row : columns === 1 ? Q.stacked : Q.grid,
    tabsTop,
    top: tabsTop + INVENTORY_LAYOUT.tabHeight / 2 + Q.listGap,
  };
}

/** The most height a warehouse form takes. The quick-sale window ends under the last whole row it has room for. */
export function formHeight(view: string, frameWidth: number, frameHeight: number): number | undefined {
  if (view !== 'inventory-sales') return FORM_HEIGHT[view];
  const { contentWidth, height, short } = inventoryLayout(frameWidth, frameWidth, frameHeight, QUICK_SALE.height),
    { row, top } = quickSaleList(contentWidth, short),
    around = top + QUICK_SALE.bottom,
    fitted = around + Math.max(1, Math.floor((height - around) / row)) * row;
  // Never so low that it would count as a short window, which is laid out in another way.
  return short ? Math.min(height, fitted) : Math.max(INVENTORY_LAYOUT.shortHeight, fitted);
}

/** Distances from the top of a short sale card to its rows; `text` is false when there is no room for the item. */
export function shortSaleRows(height: number) {
  const L = SHORT_SALE,
    { tight, bare } = L;
  if (height < tight.height) {
    const gap = Math.max(0, (height - bare.height) / 3);
    return {
      text: false,
      image: 0,
      imageSize: 0,
      name: 0,
      stock: 0,
      stepper: bare.stepper + gap,
      reward: bare.reward + gap * 2,
    };
  }
  const part = Math.min(1, (height - tight.height) / (L.height - tight.height)),
    gap = Math.max(0, (height - L.height) / 3),
    at = (low: number, normal: number): number => low + (normal - low) * part;
  return {
    text: true,
    image: at(tight.image, L.image) + gap,
    imageSize: at(tight.imageSize, L.imageSize),
    name: at(tight.name, L.name) + gap,
    stock: at(tight.stock, L.stock) + gap,
    stepper: at(tight.stepper, L.stepper) + gap * 2,
    reward: at(tight.reward, L.reward) + gap * 2.5,
  };
}

/** Centres and widths of the amount row when "Tối đa" shares it. */
export function shortSaleRow(contentWidth: number) {
  const L = SALE_ROW;
  if (contentWidth >= L.fullWidth)
    return { button: L.button, amount: L.amount, max: L.max, step: 82, stepperX: -90, maxX: 130 };
  const button = L.minButton,
    gap = L.narrowGap,
    rest = contentWidth - button * 2 - gap * 3,
    amount = rest * L.amountShare,
    max = rest - amount,
    step = (amount + button) / 2 + gap;
  return {
    button,
    amount,
    max,
    step,
    stepperX: -contentWidth / 2 + button / 2 + step,
    maxX: contentWidth / 2 - max / 2,
  };
}
