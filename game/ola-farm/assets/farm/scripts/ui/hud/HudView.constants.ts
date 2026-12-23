import { Color } from 'cc';

export const HEADER_HEIGHT = 104;

/** The line over the bottom of the map and the dark pill behind it, in design units. */
export const MAP_HINT = {
  size: 22,
  height: 40,
  /** Between the words and each end of the pill. */
  pad: 18,
  margin: 12,
  color: new Color(52, 38, 22, 170),
} as const;
/** Letters under the map buttons. */
export const NAVIGATION_TITLE = { size: 22, height: 27 } as const;

/** The column of map buttons down the right edge, with its margin. */
export const NAVIGATION_WIDTH = 172;
/** From the bottom of the screen to just over the highest button of that column. */
export const NAVIGATION_TOP = 520;

/** Width, height and offset of each header button's finger target, from the middle of its picture. */
export const HUD_TOUCH = {
  coins: [168, 96, -58, 0],
  gems: [160, 96, -57, 0],
} as const;

/**
 * Ola floats its own "minimise" button over the top right corner of every arcade game: 36 CSS pixels across, 12 from
 * the top and from the right. Nothing of ours can be pressed there, so the settings gear hangs right under it.
 */
export const HOST_HANDLE = { bottom: 48, middleFromRight: 30 } as const;
/** Gap under that button and the gear's finger target, in CSS pixels. */
export const SETTINGS_GEAR = { gap: 3, touch: 44 } as const;

/** A level that needs this much experience writes both numbers of the bar short: 235K/260K. */
export const XP_SHORT_FROM = 100_000;

/** On a phone too narrow for whole numbers, amounts from here on are written short: 12,3K. */
export const HUD_SHORT_FROM = 10_000;
