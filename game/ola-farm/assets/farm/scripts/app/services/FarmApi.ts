import type { FarmReply, FarmTransport } from '../../core/types/OnlineTypes';
import { FARM_API, REQUEST_TIMEOUT_MS } from './FarmApi.constants';
import type { ApiEnvelope } from './FarmApi.types';
import { olaToken, renewOlaToken } from './OlaBridge';

/** `crypto.randomUUID` needs a recent WebView; this only needs random bytes. */
export function uuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

/** Requests to the farm API as the player the Ola host named. */
export class FarmApi implements FarmTransport {
  constructor(private readonly account: string) {}

  async call<T>(path: string, body?: unknown, keepalive = false): Promise<FarmReply<T>> {
    const reply = await this.send<T>(path, body, keepalive);
    if (reply.ok || reply.status !== 401 || !(await renewOlaToken(this.account))) return reply;
    return this.send<T>(path, body, keepalive);
  }

  private async send<T>(path: string, body: unknown, keepalive: boolean): Promise<FarmReply<T>> {
    const abort = new AbortController(),
      timer = setTimeout(() => abort.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(FARM_API + path, {
        method: 'POST',
        keepalive,
        cache: 'no-store',
        credentials: 'omit',
        signal: abort.signal,
        headers: { Authorization: `Bearer ${olaToken() ?? ''}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const answer = (await response.json()) as ApiEnvelope | null;
      const { status } = response;
      // Busy or broken on the way: the same request may work in a moment.
      if (typeof answer?.success !== 'boolean' || status >= 500 || status === 429 || status === 408)
        throw Error(`Ola Farm API: ${status}`);
      return answer.success
        ? { ok: true, data: answer.data as T }
        : { ok: false, status, code: answer.code || `HTTP_${status}` };
    } finally {
      clearTimeout(timer);
    }
  }
}
