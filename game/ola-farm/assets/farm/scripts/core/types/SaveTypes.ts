import type { FarmState } from './StateTypes';

export interface StoragePort {
  /** The value read at this key belongs to the device, not to the account. */
  fromDevice?(key: string): boolean;
  /** True once another account is known to have taken the device farm. */
  lostDeviceFarm?(): boolean;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface FarmSettings {
  speed: number;
  sound: boolean;
  music: boolean;
}

export interface FarmClock {
  version: 1;
  savedAt: number;
  running: boolean;
}

export interface FarmPack {
  version: 2 | 4 | 5 | 6;
  contentProfile?: 'simple-1';
  current: 'free';
  free: FarmState;
  settings: FarmSettings;
  clock?: FarmClock;
}

/** Who held the farm, and what was stored, when the player chose to import. */
export interface ImportTicket {
  holder: string | null;
  handovers: number;
  copies: readonly (string | null)[];
}
