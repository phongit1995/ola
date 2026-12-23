import { REPEAT_TAP } from './constants/TapGuard.constants';

/**
 * Remembers the last tap that acted. Tapping the same control again is allowed, so "+" or "sell one" can be pressed
 * fast; a different control under a quick second tap is not. Rejected taps keep the wait going, so tapping on and on
 * never reaches the control that slid in.
 */
export class TapGuard {
  private key = '';
  private x = 0;
  private y = 0;
  private at = -Infinity;

  /** `unit`: the units `x` and `y` are in per CSS pixel. */
  accept(key: string, x: number, y: number, now: number, unit = 1): boolean {
    const near = Math.hypot(x - this.x, y - this.y) <= REPEAT_TAP.radius * unit,
      soon = now - this.at < REPEAT_TAP.milliseconds && now >= this.at;
    if (near && soon && key !== this.key) {
      this.at = now;
      return false;
    }
    this.key = key;
    this.x = x;
    this.y = y;
    this.at = now;
    return true;
  }

  reset(): void {
    this.at = -Infinity;
  }
}

export const tapGuard = new TapGuard();
