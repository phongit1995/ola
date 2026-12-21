import { FINISH_NOW } from '../shared/FinishNow.constants';

export const LIVESTOCK_LAYOUT = {
  compactMinWidth: 560,
  compactMaxHeight: 500,
  wideMinWidth: 720,
  wideWidth: 760,
  width: 560,
  height: 418,
  screenMargin: 24,
  shortHeight: 340,
  footerInset: 62,
  shortFooterInset: 50,
  feedHeight: 66,
  shortFeedHeight: 58,
  feedSize: 40,
  feedOffset: 22,
  sectionGap: 10,
  gridTop: 64,
  shortGridTop: 52,
  cellGap: 10,
  contentInset: 56,
  maxColumns: 5,
  /** A card with its text under the animal, and a lower one with its text beside it: the least each needs. */
  tallHeight: 150,
  tallWidth: 72,
  sideHeight: 88,
  sideWidth: 108,
  /** A side card narrower than this packs its clock and countdown closer. */
  sideRoomy: 122,
  /** Kept over the first row when the window has room for it. */
  topRoom: 10,
} as const;

/** A resident card in CSS pixels, measured from its edges. */
export const RESIDENT_CARD = {
  /** The button is drawn lower than a finger needs; its touch area makes up the rest. */
  actionHeight: FINISH_NOW.height,
  actionInset: 5,
  actionTouch: 44,
  /** Tall cards: from the bottom edge to the status line, and what is left over and under the animal. */
  statusBottom: 56,
  portraitTop: 20,
  portraitWidth: 64,
  portraitHeight: 72,
} as const;
