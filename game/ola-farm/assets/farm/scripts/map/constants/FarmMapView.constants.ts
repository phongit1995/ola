export const GRASS_TILE = 2048,
  GRASS_TEXTURE = 'data/unity/resources-565.png';

export const MAX_MARGIN_TREES = 2500;

export const MAX_MARGIN_ROCKS = 2000;

/** Floating numbers, in screen units: a cost starts this far under the middle of the plot's bubble, then rises. */
export const EFFECT = { costFrom: 84, costRise: 44, yieldRise: 68 } as const;
