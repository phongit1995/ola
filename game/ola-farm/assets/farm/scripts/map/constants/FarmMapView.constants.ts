export const GRASS_TILE = 2048,
  GRASS_TEXTURE = 'data/unity/resources-565.png';

export const MAX_MARGIN_TREES = 2500;

export const MAX_MARGIN_ROCKS = 2000;

/** Floating numbers, in screen units: a cost starts this far under the middle of the plot's bubble, then rises. */
export const EFFECT = { costFrom: 84, costRise: 44, yieldRise: 68 } as const;

/** Part of the free screen width a building may fill when the camera goes to it. */
export const FOCUS_WIDTH_SHARE = 0.62;

/** The line around what is selected, in screen units. */
export const OUTLINE_WIDTH = 6;
/** The opening view moves sideways off the button column in these steps, keeping a margin; design units. */
export const HOME_SHIFT = { step: 12, margin: 20 } as const;
