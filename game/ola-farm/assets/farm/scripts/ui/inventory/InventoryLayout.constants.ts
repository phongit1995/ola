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
  tabsTop: 95,
  /** Under the title band, where the summary line is on a taller window. */
  shortTabsTop: 80,
  tabHeight: 44,
  gridTop: 121,
  footerHeight: 122,
  shortFooterHeight: 96,
  footerBottom: 40,
  /** How far the frame reaches below the list, so a cut row ends inside its rounded corners. */
  gridFrameBottom: 11,
  hintOffset: 36,
  buttonHeight: 44,
  /** Wide enough for a long name on two lines. */
  preferredCellWidth: 88,
  minColumns: 3,
  maxColumns: 8,
  rowHeight: 104,
  /** The height a card needs on a short window. */
  minRowHeight: 74,
} as const;

/** Forms of a few fixed rows end under their button instead of taking the height of the warehouse. */
export const FORM_HEIGHT: Readonly<Record<string, number | undefined>> = { 'inventory-item': 472, gems: 458 };

/** A card of the quick-sale list: one row on a short window, else stacked, with its buttons beside each other. */
export const QUICK_SALE = {
  row: 62,
  /** Narrower content has no room for a name beside the two buttons. */
  rowMinWidth: 380,
  stacked: 122,
  grid: 162,
  /** The one-row card: picture, text and buttons from left to right. */
  icon: 34,
  text: 62,
  button: 92,
  gap: 8,
  /** From the top of the window to its summary line and the middle of the tabs, and what is kept under the list. */
  summaryTop: 69,
  tabsTop: 106,
  shortTabsTop: 84,
  listGap: 6,
  /** Narrower tabs all take smaller letters, rather than only the longest title shrinking. */
  tabRoomy: 96,
  bottom: 36,
  /** Room for three cards on a phone. */
  height: 536,
} as const;

/** The tab artwork drawn smaller: its corners are then as tight as a card's, and it stretches under them. */
export const STOCK_TAB = { scale: 0.25, corner: 52 } as const;

/** The name under an item, in CSS pixels: room for two lines, never shrunk below what a phone can show. */
export const STOCK_NAME = { size: 11.5, line: 1.12, height: 28, icon: 52 } as const;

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
