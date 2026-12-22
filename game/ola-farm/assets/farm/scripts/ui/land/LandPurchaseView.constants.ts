/**
 * On a screen too low for the authored card its parts move side by side, so the title band and the buttons keep their
 * size. Positions are CSS pixels from the middle of the card.
 */
export const LAND_WIDE = {
  minWidth: 420,
  width: 540,
  height: 304,
  /** From the left edge of the card to the middle of the picture. */
  picture: 142,
  pictureScale: 0.9,
  /** Middle of the picture as authored, and here. */
  pictureFrom: 56,
  pictureY: 15,
  ownershipY: 78,
  benefitY: -47,
  /** The offer fills the other half up to this distance from the right edge. */
  offerRight: 22,
  offerGap: 28,
  eyebrowY: 78,
  offerY: 38,
  requirementY: 5,
  walletY: -26,
  buttonsY: -93,
  /** Keeps the row out of the round corners of the paper. */
  buttonInset: 88,
  /** Its middle is under the picture's. */
  laterWidth: 196,
} as const;
/** The picture parts that move and shrink together. */
export const LAND_PICTURE = ['ExistingSoilLeft', 'ExistingSoilRight', 'NewGreenLand', 'LandLock'] as const;
/** Buttons keep this distance, both sides together, to the edges of the card; text a little less. */
export const LAND_BUTTON_INSET = 68;
export const LAND_TEXT_INSET = 50;
/** The card grows this wide where the screen has room, and its buttons are as high as on every form. */
export const LAND_MAX_WIDTH = 366,
  LAND_BUTTON_HEIGHT = 44;
/** "Để sau" on a card too narrow for both answers at their full size. */
export const LAND_NARROW = { below: 310, laterWidth: 84 } as const;
/** Between the buy button's words and its ends, both sides together. */
export const LAND_BUY_PAD = 18;
/** Between "Để sau" and the buy button, which always share a row. */
export const LAND_BUTTON_GAP = 10;
/** Between the coin and its price. */
export const LAND_COIN_GAP = 6;
/** A narrow card on a low screen leaves the picture out instead of shrinking everything. */
export const LAND_BARE_HEIGHT = 296;
