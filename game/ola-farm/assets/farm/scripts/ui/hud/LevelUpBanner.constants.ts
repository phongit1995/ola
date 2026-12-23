export const LEVEL_UP = {
  width: 620,
  sideMargin: 28,
  height: 168,
  /** Without anything newly opened the card only carries the title and the diamonds. */
  shortHeight: 116,
  star: 104,
  seconds: 4,
  /** Named unlocks before the rest is only counted. */
  names: 3,
  /** The engine already wraps a line that only just fits, so it counts as full a little early. */
  wrapSlack: 24,
  /** Gap under the header, and from the top edge when a dialog is open on a short screen. */
  gap: 12,
  dialogTop: 8,
  shortScreen: 900,
} as const;
