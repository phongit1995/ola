import { TIME_FIELDS } from '../constants/OnlineDefaults';

/** True when both hold the same farm, whatever the clocks in them say. */
function sameFarm(a: unknown, b: unknown): boolean {
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>,
    right = b as Record<string, unknown>,
    keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(key => key in right && (TIME_FIELDS.includes(key) || sameFarm(left[key], right[key])))
  );
}

function copyTimes(from: Record<string, unknown>, to: Record<string, unknown>): void {
  for (const key of Object.keys(from)) {
    const value = from[key];
    if (TIME_FIELDS.includes(key)) to[key] = value;
    else if (value !== null && typeof value === 'object')
      copyTimes(value as Record<string, unknown>, to[key] as Record<string, unknown>);
  }
}

/**
 * Sets the farm on screen to the times of `from` when nothing else differs, so an open window keeps the objects it was
 * drawn from. False, and nothing changed, when it is another farm.
 */
export function takeTimes(from: object, shown: object): boolean {
  if (!sameFarm(from, shown)) return false;
  copyTimes(from as Record<string, unknown>, shown as Record<string, unknown>);
  return true;
}
