/** One line of the ingredient sources: an ingredient with its picture, or a button to where it comes from. */
export interface SourceRow {
  name: string;
  image?: string;
  /** An ingredient line the warehouse does not cover. */
  missing?: boolean;
  act?: () => void;
}
