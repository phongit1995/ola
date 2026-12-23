/** The server accepts at most this many actions in one request. */
export const MAX_ACTIONS = 50;
/** Taps closer together than this travel in one request. */
export const SEND_GAP_MS = 500;
/** Waits between attempts while the server cannot be reached. */
export const RETRY_MS: readonly number[] = [1000, 2000, 4000, 8000];
/** Failures in a row before the player is told and input stops. */
export const LOST_AFTER = 2;
/** Actions waiting for one slow request before input stops. */
export const MAX_WAITING = 200;

export const ONLINE_KEYS = { Pending: 'ola-farm.online.pending', Settings: 'ola-farm.online.settings' } as const;

/** Error codes of /api/v1/ola-farm that stop the game until the player does something. */
export const ISSUE_OF_CODE = {
  FARM_DISABLED: 'disabled',
  FARM_BLOCKED: 'blocked',
  FARM_CATALOG_MISMATCH: 'outdated',
} as const;

export const FARM_NOT_OPENED = 'FARM_NOT_OPENED';
export const EXCHANGE_SHORT = 'FARM_EXCHANGE_INSUFFICIENT_KEN';
/** Ola closed the exchange while the game was open. */
export const EXCHANGE_CLOSED = 'FARM_EXCHANGE_CLOSED';

/** State fields that hold a farm time; they shift by the length of a request when the server confirms an action. */
export const TIME_FIELDS: readonly string[] = ['time', 'started', 'ready'];
