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
  pause: [80, 96, 2, 0],
} as const;
