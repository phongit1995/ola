/** The ripe bubble against its bed on screen, in design units. */
export const READY_BUBBLE = {
  /** Authored width of the bubble. */
  width: 88,
  /** Share of the bed's width it may take before it meets the bubble of the next bed. */
  plotShare: 0.55,
  minScale: 0.2,
  /** From the tip of the bubble to its middle, as authored. */
  middle: 57,
  /** Its middle over the middle of the bed, as a share of the bed's height. */
  lift: 0.12,
  /** Below this scale the "x3" is too small to read, so the crop fills the bubble instead. */
  amountFrom: 0.8,
  compactIconScale: 1.35,
} as const;

/** Finger targets of "Chín ngay" and "Hủy": width, height and offset from the middle of each. They meet, never overlap. */
export const GROWING_TOUCH = {
  finish: [224, 88, -4, 14],
  cancel: [84, 112, 6, -10],
} as const;

/** How far the growing bubble and its buttons reach from its centre, with a small margin, in design units. */
export const GROWING_BUBBLE = { left: 126, right: 202 } as const;
