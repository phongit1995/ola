/**
 * Dialog chrome is authored once in design units. Panels laid out in CSS pixels draw it at this many CSS pixels per
 * authored unit, which gives a 48-pixel title band and a 35-pixel close button on every screen.
 */
export const CSS_CHROME_SCALE = 0.565;
/** CSS pixels from the top of such a panel to the middle of its title band. */
export const CSS_TITLE_TOP = 48 * CSS_CHROME_SCALE;
/**
 * The back button in the title band, in CSS pixels: its middle from the left edge and its touch area. The face is as
 * tall as the round close button across from it.
 */
export const BACK_BUTTON = { left: 54, width: 62, height: 44, faceHeight: 35 } as const;
/** CSS pixels the title keeps from both sides of a dialog with a back button, so a long name never runs under it. */
export const BACK_TITLE_MARGIN = BACK_BUTTON.left + BACK_BUTTON.width / 2 + 6;
