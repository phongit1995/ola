import type { FarmAction, ActionResult } from './ActionTypes';
import type { ConnectionIssue } from './OnlineTypes';

export type SaveExport = 'current' | 'source' | 'backup' | 'pending' | 'legacy' | 'legacy-backup';

export type AudioKind = 'sound' | 'music';

export type SessionEvents = {
  /** A message for the player; views decide how to show it. */
  toast: [string];
  /** An action was applied and persisted. */
  committed: [FarmAction, ActionResult];
  /** The whole farm was swapped (import, restart, retried save). */
  replaced: [];
  /** Persisting failed; the session is paused until a retry or import succeeds. */
  saveFailed: [];
  /** Another window took the farm over; this one stopped. `replaced` follows once it plays again. */
  displaced: [];
  /** The connection to the online farm changed; null once it works again. */
  connection: [ConnectionIssue | null];
  /** A KEN exchange started or ended. */
  exchange: [];
  /** Pause state changed. */
  paused: [boolean];
};

export interface Dispatch {
  ok: boolean;
  result: ActionResult;
}

/** What the UI needs to know about a farm the server keeps. */
export interface OnlineFarm {
  readonly issue: ConnectionIssue | null;
  /** A retry the server has not answered yet. */
  readonly checking: boolean;
  /** Diamonds on their way from a KEN exchange; 0 when none is running. */
  readonly arriving: number;
  readonly exchangeOpen: boolean;
  /** Diamonds of an exchange that finished after the game was closed. */
  readonly received: number;
  /** False when an exchange is already running or not open. */
  buyDiamonds(diamonds: number): boolean;
  retry(): void;
}
