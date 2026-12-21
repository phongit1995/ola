/** One button of a question dialog. */
export interface QuestionAnswer {
  id: string;
  title: string;
  action: () => void;
  enabled?: boolean;
  /** The answer that changes nothing. */
  quiet?: boolean;
  /** Loses something for good: drawn plain with a warning colour, never as the inviting green button. */
  danger?: boolean;
}
