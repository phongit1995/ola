export const HEADER_HEIGHT = 104;

export const COMPACT_WIDTH = 900;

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
