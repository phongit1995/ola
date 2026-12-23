/**
 * Server time in milliseconds, counted on a clock the player cannot set. It never runs ahead of the server: work that is
 * finished here is finished there by the time the request arrives.
 */
export class ServerClock {
  private offset: number | null = null;

  constructor(readonly elapsed: () => number) {}

  /** `roundTrip` bounds how long ago `serverTime` was read, so it bounds the offset too. */
  observe(serverTime: number, roundTrip: number): void {
    const least = serverTime - this.elapsed(),
      most = least + Math.max(0, roundTrip);
    this.offset = this.offset === null ? least : Math.min(most, Math.max(least, this.offset));
  }

  now(): number {
    return Math.floor(this.elapsed() + (this.offset ?? 0));
  }
}
