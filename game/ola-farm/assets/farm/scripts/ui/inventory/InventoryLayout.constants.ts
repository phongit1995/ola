/** CSS-pixel sizes for the warehouse in the factory frame; width, split and padding follow FACTORY_LAYOUT. */
export const INVENTORY_LAYOUT = {
  width: 560,
  splitWidth: 620,
  splitMinWidth: 560,
  splitMaxHeight: 500,
  height: 526,
  screenMargin: 24,
  padding: 26,
  buttonInset: 4,
  shortHeight: 420,
  summaryTop: 62,
  tabsTop: 92,
  tabHeight: 36,
  gridTop: 114,
  footerHeight: 114,
  shortFooterHeight: 90,
  footerBottom: 40,
  hintOffset: 36,
  buttonHeight: 44,
  preferredCellWidth: 75,
  minColumns: 3,
  maxColumns: 8,
  rowHeight: 96,
  /** Two rows fill a short window's grid, down to the height a card needs. */
  shortRowHeight: 80,
  minRowHeight: 72,
} as const;

/** The sale dialog on a short screen: distances from the top of the card, at the lowest height it has to fit. */
export const SHORT_SALE = {
  /** Lower cards cannot stack every row of the tall layout above the button. */
  below: 460,
  height: 296,
  image: 82,
  imageSize: 52,
  imageX: -110,
  textX: 40,
  name: 72,
  stock: 96,
  stepper: 138,
  reward: 185,
  /** The same rows closed up, for a browser window on its side or a small iframe. */
  tight: { height: 246, image: 71, imageSize: 40, name: 61, stock: 81, stepper: 113, reward: 148 },
  /** Lower still, only the amount and what it pays fit above the button. */
  bare: { height: 206, stepper: 72, reward: 108 },
} as const;

/** The amount row of the sale dialog: − amount + and, on a short screen, "Tối đa" after them. */
export const SALE_ROW = {
  /** From this width the row has its full sizes; a narrower card shares out what it has. */
  fullWidth: 410,
  button: 52,
  minButton: 44,
  amount: 96,
  max: 150,
  gap: 8,
  narrowGap: 6,
  /** Part of what the two buttons leave that the amount takes on a narrower card. */
  amountShare: 0.4,
} as const;
