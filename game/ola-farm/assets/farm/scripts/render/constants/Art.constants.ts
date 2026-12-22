export const TOWN_UI_PREFIX = 'town-ui/';

export const PLOT_UI_PREFIX = 'plot-ui/';

export const ISLAND_UI_PREFIX = 'island-ui/';

/** Text font with every Vietnamese letter; the ported one has none of ơ, ư or the stacked accents. */
export const TEXT_FONT = 'fonts/Baloo2-SemiBold';

/** Dialogs in design units draw island frames at this scale: 0.45 in CSS pixels, like the factory's and the warehouse's. */
export const FRAME_SCALE = 0.8;

/**
 * Some frames are drawn with rounder corners than the white cards; this much smaller they have the same 12–13 CSS
 * pixels, so a green button matches the white one beside it and the card around it.
 */
export const FRAME_CORNER: Readonly<Record<string, number>> = { green: 0.68 };
