import type { FarmAction } from './ActionTypes';
import type { FarmState } from './StateTypes';

/** `revision` counts the changes since the farm was started, `epoch` how often it was started over. */
export interface FarmVersion {
  epoch: number;
  revision: number;
}

/** The farm as the server settled it at `serverTime`, in milliseconds. */
export interface FarmSnapshot extends FarmVersion {
  serverTime: number;
  state: FarmState;
}

/** `maxDiamonds` is the boost price the player saw; the server refuses to charge more. */
export type SentAction = FarmAction & { maxDiamonds?: number };

/** Actions sent as one request. Repeating it with the same `commandId` never applies it twice. */
export interface FarmCommand extends FarmVersion {
  commandId: string;
  actions: SentAction[];
}

/** KEN to diamonds. Repeating it with the same `orderId` never charges twice. */
export interface KenOrder {
  orderId: string;
  diamonds: number;
  ken: number;
}

/** What the server has not confirmed yet, kept on the device in case the game is closed first. */
export interface PendingWork extends FarmVersion {
  /** The build whose prices the player saw. */
  catalogVersion: string;
  command: FarmCommand | null;
  queue: SentAction[];
  order: KenOrder | null;
}

export type FarmReply<T> = { ok: true; data: T } | { ok: false; status: number; code: string };

export interface FarmTransport {
  /** Rejects when no usable answer came back; the same request may then be sent again. */
  call<T>(path: string, body?: unknown, keepalive?: boolean): Promise<FarmReply<T>>;
}

export interface OpenReply {
  snapshot: FarmSnapshot;
  kenExchangeEnabled: boolean;
}

export interface CommandReply {
  status: 'ok' | 'rejected' | 'stale';
  applied: number;
  errorCode?: string;
  snapshot: FarmSnapshot;
}

export interface OrderReply extends KenOrder {
  kenAfter: number;
  snapshot: FarmSnapshot;
}

export interface SettleReply {
  /** False: the order was not paid and never will be. */
  completed: boolean;
  snapshot: FarmSnapshot;
}

/** Why the online farm takes no input: `lost` heals by itself, the others need the player. */
export type ConnectionIssue = 'lost' | 'outdated' | 'disabled' | 'blocked' | 'signedOut';

/** `moved`: the farm was played on another device in between. `rejected`: the server refused an action. */
export type SnapshotCause = 'ok' | 'moved' | 'rejected' | 'restarted';

export type SyncEvents = {
  snapshot: [FarmSnapshot, SnapshotCause, SentAction | null];
  issue: [ConnectionIssue | null];
  /** An exchange ended, with the error code when it was refused. */
  order: [KenOrder, string | null];
};

/** Unconfirmed work on this device, one entry per visit, so open windows never write over each other. */
export interface PendingStore {
  visits(): string[];
  read(visit: string): string | null;
  /** An empty text forgets the entry. */
  write(visit: string, text: string): void;
}

export interface SyncOptions {
  transport: FarmTransport;
  catalogVersion: string;
  store: PendingStore;
  clock: { observe(serverTime: number, roundTrip: number): void; elapsed(): number };
  newId(): string;
}
