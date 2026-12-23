import { Color } from 'cc';

/** What a tag says at a glance: something to take, something to do, or nothing yet. */
export const TAG_COLORS = {
  ready: new Color(48, 118, 24),
  wants: new Color(190, 58, 22),
  idle: new Color(113, 69, 40),
} as const;

export const YARD_PREFABS: Record<string, string> = {
  layer: 'yard-coop',
  'dairy-cow': 'yard-cowshed',
  pig: 'yard-pigpen',
  sheep: 'yard-sheepfold',
};

export const HERD_STYLE: Record<string, { scale: number; slots: ReadonlyArray<readonly [number, number]> }> = {
  // Keep the first three places; the added pair stands farther back, inside the same front fences.
  layer: {
    scale: 0.53,
    slots: [
      [-43, 14],
      [0, -4],
      [43, 14],
      [-24, 20],
      [24, 20],
    ],
  },
  'dairy-cow': {
    scale: 0.78,
    slots: [
      [-55, 12],
      [0, -6],
      [55, 12],
      [-29, 18],
      [29, 18],
    ],
  },
  pig: {
    scale: 0.73,
    slots: [
      [-50, 12],
      [0, -5],
      [50, 12],
      [-26, 19],
      [26, 19],
    ],
  },
  sheep: {
    scale: 0.68,
    slots: [
      [-52, 13],
      [0, -5],
      [52, 13],
      [-28, 19],
      [28, 19],
    ],
  },
};

/** Map scale of a building's tag: `onScreen` is the size it aims for in screen units. */
export const TAG_SCALE = {
  open: { least: 0.8, most: 1.8, onScreen: 0.9 },
  closed: { least: 1, most: 5.2, onScreen: 0.95 },
} as const;

/** A closed pen's tag: its least width, and the frame around text of any length ("Đói 4", "Ready 12"). */
export const HERD_TAG = { width: 92, letter: 11.5, margin: 24 } as const;
/** The tag artwork has its shadow on the right, so its middle is a little left of the picture's. */
export const TAG_TEXT_X = -5;
