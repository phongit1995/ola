/** Where the queue's slots go, in CSS pixels from the queue's top left corner. */
export type QueueGrid = {
  columns: number;
  /** What a slot shows is drawn at this size; its card can be wider, and is taller in a row that holds a job. */
  slot: number;
  slotWidth: number;
  boost: { readonly height: number; readonly inset: number };
  /** Top and height of each row. */
  tops: number[];
  rowHeights: number[];
  contentHeight: number;
  width: number;
  left: number;
  /** What shows of `contentHeight`; the rest scrolls. */
  height: number;
};
