/** Where the queue's slots go, in CSS pixels from the queue's top left corner. */
export type QueueGrid = {
  columns: number;
  slot: number;
  boost: { readonly height: number; readonly gap: number };
  /** Top of each row. */
  tops: number[];
  contentHeight: number;
  width: number;
  left: number;
  /** What shows of `contentHeight`; the rest scrolls. */
  height: number;
};
