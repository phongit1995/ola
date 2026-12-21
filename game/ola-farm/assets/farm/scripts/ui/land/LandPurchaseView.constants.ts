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
  pictureY: 14,
  ownershipY: 78,
  benefitY: -52,
  /** The offer fills the other half up to this distance from the right edge. */
  offerRight: 22,
  offerGap: 28,
  eyebrowY: 74,
  offerY: 38,
  requirementY: 5,
  walletY: -26,
  buttonsY: -93,
  /** Keeps the row out of the round corners of the paper. */
  buttonInset: 88,
  laterWidth: 150,
} as const;
/** The picture parts that move and shrink together. */
export const LAND_PICTURE = ['ExistingSoilLeft', 'ExistingSoilRight', 'NewGreenLand', 'LandLock'] as const;
/** Buttons keep this distance, both sides together, to the edges of the card; text a little less. */
export const LAND_BUTTON_INSET = 68;
export const LAND_TEXT_INSET = 50;
/** Between "Để sau" and the buy button, which always share a row. */
export const LAND_BUTTON_GAP = 10;
/** Between the coin and its price. */
export const LAND_COIN_GAP = 6;
/** A narrow card on a low screen leaves the picture out instead of shrinking everything. */
export const LAND_BARE_HEIGHT = 296;
