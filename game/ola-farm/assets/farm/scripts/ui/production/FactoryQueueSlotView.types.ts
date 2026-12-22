/** What one queue slot shows: a batch waiting in the tray, the running job, a queued job, or nothing. */
export interface QueueSlotJob {
  image: string;
  /** Countdown, "Chờ" or "Nhận". */
  label: string;
  tone: 'ready' | 'running' | 'queued';
  /** The green "Nhận" drawn at the foot of the finished batches; the whole card is what gets tapped. */
  collect?: { readonly height: number; readonly inset: number };
  /** Finish-now button at the foot of the card. */
  boost?: {
    id: string;
    price: number;
    look: { readonly height: number; readonly inset: number };
    action: () => void;
    enabled: boolean;
  };
  /** A queued job's cancel button; the running job and ready batches cannot be cancelled. */
  cancel?: { id: string; action: () => void; enabled: boolean };
}

/** A slot's card in CSS pixels; `content` is the square its picture and time are drawn in, at the top of the card. */
export interface QueueSlotSize {
  width: number;
  height: number;
  content: number;
}
