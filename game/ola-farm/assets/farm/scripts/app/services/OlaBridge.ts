import { OLA_BRIDGE_EVENT, OLA_BRIDGE_SOURCE, TOKEN_RETRY_MS, TOKEN_TIMEOUT_MS } from './OlaBridge.constants';
import type { OlaBridgeMessage, OlaTokenRequest, ReactNativeWebViewPort } from './OlaBridge.types';
import { accountFromToken } from '../../core/AccountStorage';
import { parseLocale } from '../../core/i18n/I18n';
import type { Locale } from '../../core/i18n/I18n.types';

/**
 * The Ola arcade bridge, as in game/src/sdk/bridge.ts: the web host embeds the game in an iframe and answers with
 * `postMessage`; the mobile host runs it in a WebView and dispatches `message` events on `document`.
 */
const browser = typeof window !== 'undefined' && typeof document !== 'undefined';

function nativePort(): ReactNativeWebViewPort | null {
  return (globalThis as { ReactNativeWebView?: ReactNativeWebViewPort }).ReactNativeWebView ?? null;
}

function framed(): boolean {
  return browser && window.parent !== window;
}

function parentOrigin(): string | null {
  if (!framed() || !document.referrer) return null;
  try {
    return new URL(document.referrer).origin;
  } catch {
    return null;
  }
}

function hosted(): boolean {
  return nativePort() !== null || framed();
}

function send(type: string, data?: unknown): void {
  const message: OlaBridgeMessage = { source: OLA_BRIDGE_SOURCE.Game, type, data };
  const native = nativePort();
  try {
    if (native) native.postMessage(JSON.stringify(message));
    else if (framed()) window.parent.postMessage(message, parentOrigin() ?? '*');
  } catch (error) {
    // The same as a host that never got it: whoever asked keeps waiting and asks again.
    console.warn(error);
  }
}

function hostMessage(raw: unknown): OlaBridgeMessage | null {
  let value = raw;
  if (typeof raw === 'string')
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  const message = value as OlaBridgeMessage | null;
  return message && message.source === OLA_BRIDGE_SOURCE.Host && typeof message.type === 'string' ? message : null;
}

/** Calls back with every message from the host until the returned function is called. */
function listenToHost(listener: (message: OlaBridgeMessage) => void): () => void {
  const origin = parentOrigin();
  const accept = (raw: unknown): void => {
    const message = hostMessage(raw);
    if (message) listener(message);
  };
  const fromParent = (event: MessageEvent): void => {
    if (!framed() || event.source !== window.parent || (origin !== null && event.origin !== origin)) return;
    accept(event.data);
  };
  const fromNative = (event: Event): void => accept((event as MessageEvent).data);
  window.addEventListener('message', fromParent);
  document.addEventListener('message', fromNative);
  return () => {
    window.removeEventListener('message', fromParent);
    document.removeEventListener('message', fromNative);
  };
}

let playerToken: string | null = null;

/** The access token the host last answered with; null when playing the farm of the device. */
export function olaToken(): string | null {
  return playerToken;
}

/** Asks the host for a new token after the server refused the last one. Null when it has none for this player. */
export function renewOlaToken(account: string): Promise<string | null> {
  if (!browser || !hosted()) return Promise.resolve(null);
  return new Promise(resolve => {
    const finish = (token: string | null): void => {
      clearTimeout(timer);
      stopListening();
      if (token) playerToken = token;
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), TOKEN_TIMEOUT_MS);
    const stopListening = listenToHost(message => {
      if (message.type !== OLA_BRIDGE_EVENT.Token) return;
      const token = typeof message.data === 'string' ? message.data.trim() : null;
      finish(accountFromToken(token) === account ? token : null);
    });
    send(OLA_BRIDGE_EVENT.GetToken);
  });
}

/** Asks the host to read the player's balance again. */
export function olaRefreshUser(): void {
  if (browser) send(OLA_BRIDGE_EVENT.RefreshUser);
}

/** Tells the Ola host the farm is on screen; the host then pushes its state, as for every arcade game. */
export function olaReady(): void {
  if (browser) send(OLA_BRIDGE_EVENT.Ready);
}

/** The language from `?lang=vi|en` on the game URL, which the Ola host can set; Vietnamese when absent. */
export function olaLocale(): Locale {
  if (!browser) return 'vi';
  return parseLocale(new URLSearchParams(location.search).get('lang')) ?? 'vi';
}

/**
 * The player's Ola account: from `?token=` first (standalone testing), otherwise from the token the host answers with.
 * A host that is silent, or answers with no readable account, is never taken for "no account": that would open, and
 * save into, another farm than the player's.
 */
export function requestOlaToken(): OlaTokenRequest {
  const known = (account: string | null): OlaTokenRequest => ({
    account: Promise.resolve(account),
    unanswered: new Promise<void>(() => {}),
    hosted: () => true,
    ask: () => {},
    cancel: () => {},
  });
  if (!browser) return known(null);
  const query = new URLSearchParams(location.search).get('token')?.trim();
  if (query) {
    playerToken = query;
    return known(accountFromToken(query));
  }

  let heard = false;
  let answer!: (account: string) => void, giveUp!: () => void;
  const account = new Promise<string>(resolve => (answer = resolve)),
    unanswered = new Promise<void>(resolve => (giveUp = resolve));
  const ask = (): void => send(OLA_BRIDGE_EVENT.GetToken);
  const retry = setInterval(ask, TOKEN_RETRY_MS),
    timer = setTimeout(giveUp, TOKEN_TIMEOUT_MS);
  const stopListening = listenToHost(message => {
    heard = true;
    if (message.type !== OLA_BRIDGE_EVENT.Token) return;
    const token = typeof message.data === 'string' ? message.data.trim() : null,
      player = accountFromToken(token);
    // The host did hear us; asking on would only repeat its sign-in failure.
    clearInterval(retry);
    if (!player) return giveUp();
    cancel();
    playerToken = token;
    answer(player);
  });
  function cancel(): void {
    clearInterval(retry);
    clearTimeout(timer);
    stopListening();
  }
  ask();
  return { account, unanswered, hosted: () => heard || hosted(), ask, cancel };
}

let kenBalance: number | null = null;
const kenListeners = new Set<(ken: number) => void>();
let watchingKen = false;

/**
 * Listens for the host's KEN balance (`ken_updated`), which Ola sends after `ready` and whenever it changes.
 * Call before `olaReady()` so the first balance is not missed. Standalone play never receives one.
 */
export function watchOlaKen(): void {
  if (!browser || watchingKen) return;
  watchingKen = true;
  listenToHost(message => {
    if (message.type !== OLA_BRIDGE_EVENT.KenUpdated) return;
    const ken = (message.data as { ken?: unknown } | undefined)?.ken;
    if (typeof ken !== 'number' || !Number.isSafeInteger(ken) || ken < 0) return;
    kenBalance = ken;
    kenListeners.forEach(listener => listener(ken));
  });
}

/** The player's KEN as last reported by the host; null until Ola sends one (or when playing standalone). */
export function olaKen(): number | null {
  return kenBalance;
}

export function onOlaKen(listener: (ken: number) => void): () => void {
  kenListeners.add(listener);
  return () => kenListeners.delete(listener);
}
