import type { Art } from '../../render/Art';
import type { FarmSync } from '../../core/online/FarmSync';
import type { ServerClock } from '../../core/online/ServerClock';

/** A farm the server keeps, already read. */
export interface OpenedFarm {
  sync: FarmSync;
  clock: ServerClock;
}

/** Single-use handoff between the authored Loading and Farm scenes. */
export interface PreparedFarm {
  art: Art;
  /** Ola account from the host's access token; null plays the device-wide save. */
  account: string | null;
  /** Set together with `account`: the farm of that account on the server. */
  online: OpenedFarm | null;
  isHidden(): boolean;
  complete(): void;
  fail(error: unknown): void;
}
