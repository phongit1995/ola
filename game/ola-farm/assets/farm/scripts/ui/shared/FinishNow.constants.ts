/** The finish-now button on a card, in CSS pixels; pens and factories share it. */
export const FINISH_NOW = {
  height: 36,
  captionY: 7.5,
  captionSize: 11,
  priceY: -7,
  priceSize: 13,
  gemSize: 15,
  gemGap: 3,
  /** Kept free at both ends of the button. */
  inset: 4,
} as const;
/** The wallet's white-edged diamond, which stays readable on green. */
export const FINISH_NOW_ICON = 'plot-ui/gemOutline';
