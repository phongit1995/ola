import { DEVICE_FARM_OWNER_KEY } from './constants/SaveKeys';
import { t } from './i18n/I18n';
import { ONLINE_KEYS } from './constants/OnlineDefaults';
import type { PendingStore } from './types/OnlineTypes';
import type { StoragePort } from './types/SaveTypes';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The Ola account named by an access token (`data.id` in the JWT payload). The signature is not checked:
 * the id only chooses which local save opens, and a forged token can only reach another local save.
 */
export function accountFromToken(token: string | null | undefined): string | null {
  const payload = token?.split('.')[1];
  if (!payload) return null;
  try {
    const id = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))?.data?.id;
    return typeof id === 'string' && UUID.test(id) ? id.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** What the online farm keeps on this device, apart per account. The farm itself is on the server. */
export function onlineStorage(base: StoragePort, account: string): StoragePort {
  return {
    getItem: key => base.getItem(`${key}@${account}`),
    setItem: (key, value) => base.setItem(`${key}@${account}`, value),
  };
}

export function pendingStore(
  base: Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>,
  account: string
): PendingStore {
  const prefix = `${ONLINE_KEYS.Pending}@${account}@`;
  return {
    visits: () =>
      Array.from({ length: base.length }, (_, i) => base.key(i) ?? '')
        .filter(key => key.startsWith(prefix))
        .map(key => key.slice(prefix.length)),
    read: visit => base.getItem(prefix + visit),
    write: (visit, text) => (text ? base.setItem(prefix + visit, text) : base.removeItem(prefix + visit)),
  };
}

/**
 * Keeps each Ola account's farm apart on a shared device by suffixing every key with `@account`.
 * The farm saved before accounts were known goes to the first account that saves; later accounts start fresh.
 * Without an account (standalone play or no token) the device-wide keys are used as before.
 * An account that already has its own backup never falls back to the device farm: its farm is lost, not new.
 */
export function accountStorage(base: StoragePort, account: string | null): StoragePort {
  if (!account) return base;
  const readOwner = (): string | null => base.getItem(DEVICE_FARM_OWNER_KEY) ?? null;
  let owner = readOwner(),
    lost = false;
  // Never through getItem below: it falls back to the device farm and would vouch for a write that was dropped.
  const write = (key: string, value: string): void => {
    base.setItem(key, value);
    if (base.getItem(key) !== value) throw Error(t('save.notKept'));
  };
  const own = (key: string): string | null => base.getItem(`${key}@${account}`) ?? null,
    fromDevice = (key: string): boolean =>
      own(key) === null && (owner === null || owner === account) && own(`${key}.backup`) === null;
  return {
    fromDevice,
    lostDeviceFarm: () => lost,
    getItem: key => (fromDevice(key) ? base.getItem(key) : own(key)),
    setItem: (key, value) => {
      // Settled before any farm is written: another account may have taken the device farm since this one opened.
      if (owner === null) {
        owner = readOwner();
        lost = owner !== null && owner !== account;
        if (owner === null) {
          write(DEVICE_FARM_OWNER_KEY, account);
          owner = account;
        }
      }
      write(`${key}@${account}`, value);
    },
  };
}
