import { Color } from 'cc';

export const SEED_COST_COLOR = new Color(155, 65, 47);
export const SEED_FADED_COLOR = new Color(255, 255, 255, 120);
export const SEED_LOCKED_COLOR = new Color(196, 58, 42);

/** The seed strip in design units: its tray, and a tile with its picture, price and name. */
export const SEED_TRAY = {
  tile: 146,
  minWidth: 460,
  padding: 14,
  rim: 6,
  /** Part of the last tile on show while the strip goes on. */
  peek: 0.5,
  tileY: 17,
  iconY: 14,
  icon: 64,
  priceY: -33,
  nameY: -76,
  nameHeight: 28,
  nameSize: 23,
  infoGap: 8,
} as const;
