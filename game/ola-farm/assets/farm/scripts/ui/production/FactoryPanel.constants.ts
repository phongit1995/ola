/** The line under the ingredients with the space above it, in CSS pixels. */
export const RECIPE_HINT_HEIGHT = 28;

/** The list of recipes, in CSS pixels: its title, and a row, which closes up a little beside the queue. */
export const RECIPE_LIST = { head: 32, row: 104, tightRow: 94 } as const;

/**
 * The chosen recipe at the top of the workspace, in CSS pixels. Beside the queue of a low landscape window the column
 * is under `narrowBelow` wide: the name takes the whole first line, the time and the pin go on a second, and the
 * ingredients stand one to a row.
 */
export const RECIPE_HERO = {
  height: 72,
  splitHeight: 60,
  narrowBelow: 230,
  narrowHeight: 100,
  narrowSecondLine: 76,
} as const;
