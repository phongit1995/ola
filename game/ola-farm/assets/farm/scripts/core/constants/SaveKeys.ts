/** Stable storage IDs; persisted farm40:* item IDs remain independent of display branding. */
export const FARM_KEY = 'ola-farm-cocos-40-v1';
export const SIMPLE_FARM_KEY = 'ola-farm-cocos-simple-v1';

/** Read-only aliases preserve saves from before the Ola Farm rename, including recovery copies. */
export const PREVIOUS_SAVE_KEYS: Readonly<Record<string, string>> = {
  [FARM_KEY]: 'happy-farm-cocos-40-v1',
  [SIMPLE_FARM_KEY]: 'happy-farm-cocos-simple-v1',
};

/** Which Ola account owns the saves written before farms were kept per account; that account inherits them. */
export const DEVICE_FARM_OWNER_KEY = 'ola-farm.device-owner';

/** Where the farm in memory was read, best copy first. A copy from further down never replaces one from further up. */
export const SAVE_ORIGIN = { own: 0, device: 1, renamed: 2, none: 3 } as const;
