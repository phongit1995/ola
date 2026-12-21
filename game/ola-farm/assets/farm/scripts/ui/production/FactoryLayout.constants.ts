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
  /** Two columns: the queue's usual and smallest width, and what the recipe keeps when the window is narrow. */
  queueWidth: 236,
  queueMinWidth: 80,
  recipeWidth: 220,
  footerBottom: 40,
} as const;

/** Queue slots in CSS pixels; the row scrolls sideways when they do not all fit. */
export const QUEUE_SLOT_SIZE = 64,
  /** Largest slot when the whole queue fits, e.g. on a desktop window. */
  QUEUE_SLOT_MAX = 88,
  QUEUE_SLOT_GAP = 8,
  /** How much of the next slot shows at the end of a row that scrolls: its edge, never half of its price. */
  QUEUE_PEEK = 0.25,
  /** Finish-now button under each job: what it does over its diamond price. */
  QUEUE_BOOST_HEIGHT = 44,
  QUEUE_BOOST_GAP = 4,
  /** CSS pixels from the dialog's top edge to the queue row, just under the title band. */
  QUEUE_ROW_TOP = 60;
