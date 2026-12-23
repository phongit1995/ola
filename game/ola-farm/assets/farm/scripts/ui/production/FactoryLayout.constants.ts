import { FINISH_NOW } from '../shared/FinishNow.constants';

export const FACTORY_LAYOUT = {
  splitMinWidth: 480,
  splitMaxHeight: 500,
  /** Below this height the queue above the recipe leaves it no room, so narrower windows split too. */
  shortHeight: 400,
  shortMinWidth: 360,
  width: 560,
  splitWidth: 620,
  height: 490,
  splitHeight: 350,
  screenMargin: 24,
  padding: 28,
  /** Stacked on a phone, where the queue takes two rows. */
  tallMaxWidth: 460,
  tallHeight: 566,
  /** Two columns: how many slots share a queue row, and what the recipe keeps when the window is narrow. */
  splitColumns: 3,
  recipeWidth: 190,
  columnGap: 18,
  footerBottom: 40,
} as const;

/** The queue in CSS pixels: slots wrap onto new rows and are never cut at the side. */
export const QUEUE_GRID = {
  minSlot: 54,
  /** Largest slot, e.g. on a desktop window. */
  maxSlot: 88,
  /** Largest slot where rows wrap. */
  wrappedMaxSlot: 60,
  /** A card is wider than what it shows, so its button's words stay clear of the round ends. */
  cardMaxWidth: 84,
  /** The same beside a recipe, which needs the width more. */
  splitCardMaxWidth: 72,
  gap: 8,
  /** Five slots and the ready batches. */
  maxSlots: 6,
  /** Kept for the recipe under a stacked queue; the queue scrolls down past that. */
  recipeHeight: 100,
  /** Between the queue, or the recipe, and what is under it. */
  sectionGap: 14,
  footerGap: 8,
  /** The most a recipe moves down from the queue when the window has room to spare. */
  spareGap: 26,
  /** The line under the queue that says how locked slots open. */
  noteHeight: 18,
  /** Extra room above and beside the grid inside its mask, for the cancel badges on the slot corners. */
  overhang: 12,
} as const;
export const QUEUE_SLOT_GAP = QUEUE_GRID.gap,
  /** CSS pixels from the dialog's top edge to the queue, just under the title band. */
  QUEUE_ROW_TOP = 60;
/** Finish-now button at the foot of a job's card, and the space under it; low windows leave out its caption. */
export const QUEUE_BOOST = {
  full: { height: FINISH_NOW.height, inset: 4 },
  tight: { height: 26, inset: 2 },
  /** Between the button and the sides of the card. */
  side: 3,
  touch: 44,
} as const;
/** The price of the next slot, on a button at the foot of its card. */
export const QUEUE_BUY = { height: 26, inset: 4, size: 13, coin: 15 } as const;
