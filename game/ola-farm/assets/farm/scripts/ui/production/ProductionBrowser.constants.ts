import { Color } from 'cc';

export const TOUCH = 88;

/** The ingredient sources dialog, in design units: the recipe's name, and one row. */
export const SOURCES = { row: 110, head: 72 } as const;
/** The same on a window too low for them. */
export const TIGHT_SOURCES = { row: 92, head: 40 } as const;

/** The list of workshops: the line over it, a card's button, and the window width that takes two cards in a row. */
export const INDUSTRIES = { head: 64, button: 124, twoColumns: 860 } as const;
/** Picture of a recipe that is not open yet. */
export const INDUSTRY_LOCKED = new Color(255, 255, 255, 120);
