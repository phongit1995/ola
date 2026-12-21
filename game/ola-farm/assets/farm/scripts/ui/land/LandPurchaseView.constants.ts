/**
 * On a screen too low for the authored card its parts move side by side, so the title band and the buttons keep their
 * size. Positions are CSS pixels from the middle of the card.
 */
export const LAND_WIDE = {
  minWidth: 420,
  width: 540,
  height: 288,
  /** From the left edge of the card to the middle of the picture. */
  picture: 142,
  pictureScale: 0.9,
  /** Middle of the picture as authored, and here. */
  pictureFrom: 76,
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
  buttonsY: -97,
  /** Keeps the row out of the round corners of the paper. */
  buttonInset: 88,
  laterWidth: 150,
  buyHeight: 48,
  buttonGap: 12,
} as const;
/** The picture parts that move and shrink together. */
export const LAND_PICTURE = ['ExistingSoilLeft', 'ExistingSoilRight', 'NewGreenLand', 'LandLock'] as const;
/** Buttons keep this distance, both sides together, to the edges of the card; text a little less. */
export const LAND_BUTTON_INSET = 68;
export const LAND_TEXT_INSET = 50;
/** The widest a price gets, and the room the coin takes left of it. */
export const LAND_PRICE_WIDTH = 206;
export const LAND_COIN_ROOM = 32;
/** A narrow card on a low screen leaves the picture out instead of shrinking everything. */
export const LAND_BARE_HEIGHT = 330;
