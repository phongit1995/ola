import { Color } from 'cc';

/** String keys for each plot group's name; translate with `t` where it is shown. */
export const GROUP_NAMES = { crop: 'plots.groupCrop', pen: 'plots.groupPen', pond: 'plots.groupPond' } as const;

/** The guides read at 14 CSS pixels, in design units: text, headings, the space around them and at the end. */
export const GUIDE = { text: 25, heading: 25, headingGap: 4, gap: 26, end: 24 } as const;
/** The line over the coin packs. */
export const COINS_HEAD = 76;
export const MENU_ROW_COLOR = new Color(250, 240, 195);
/** Window of a question dialog, in design units. */
export const QUESTION_SIZE = { width: 660, height: 456 } as const;
export const MENU_INPUT_COLOR = new Color(255, 250, 225);
/** From this dialog width the menu shows its eight choices on two rows. */
export const WIDE_MENU = 800,
  WIDE_MENU_HEIGHT = 590;
/** From one row of the menu to the next, and the line under the last one. */
export const MENU_ROW = 158,
  MENU_FOOT = 78;
