/** One button of a question dialog. */
export interface QuestionAnswer {
  id: string;
  title: string;
  action: () => void;
  enabled?: boolean;
  /** The answer that changes nothing. */
  quiet?: boolean;
}
