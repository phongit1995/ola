import { Color } from 'cc';

/** The ingredient sources dialog, in design units: the recipe's name, and one row. */
export const SOURCES = { row: 110, head: 72 } as const;
/** Its window: a wide screen would draw one short line on a very long button. */
export const SOURCES_SIZE = { width: 760, height: 900 } as const;
/** The same on a window too low for them. */
export const TIGHT_SOURCES = { row: 92, head: 40 } as const;

/** The list of workshops: the line over it, and a card's button. */
export const INDUSTRIES = { head: 64, button: 112 } as const;
/** Picture of a recipe that is not open yet. */
export const INDUSTRY_LOCKED = new Color(255, 255, 255, 120);
