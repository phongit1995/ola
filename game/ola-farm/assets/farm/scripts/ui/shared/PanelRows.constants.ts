/** Rows of the lists in design units: from one to the next, the card itself, and its two lines of text. `gap` is 8 CSS px. */
export const PANEL_ROW = {
  pitch: 114,
  height: 100,
  /** From this window width the cards stand two in a row. */
  twoColumns: 860,
  titleY: 18,
  titleSize: 26,
  noteY: -18,
  noteSize: 22,
  /** A name this much wider than its room goes on two lines, closer together, with the note under them. */
  shrink: 1.15,
  wrapSize: 23,
  wrapTitleY: 14,
  wrapNoteY: -32,
  /** From the left edge of a card to its picture's middle, and to the text after it. */
  icon: 58,
  iconSize: 74,
  text: 108,
  gap: 14,
  /** Between a card's button and its right edge. */
  edge: 13,
} as const;

/** Smallest letters anywhere, in CSS pixels. What would be written smaller is worded shorter instead. */
export const READABLE_TEXT = 11;
