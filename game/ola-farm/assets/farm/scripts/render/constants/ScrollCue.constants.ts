import { Color } from 'cc';

/** The bar that shows a list goes on, in CSS pixels. */
export const SCROLL_CUE = {
  thickness: 4,
  /** From the edge of the visible list to the middle of the bar. */
  offset: 5,
  /** Kept free at both ends of the list. */
  inset: 4,
  minThumb: 28,
} as const;

export const SCROLL_TRACK_COLOR = new Color(113, 69, 40, 45);
export const SCROLL_THUMB_COLOR = new Color(150, 92, 54, 210);
