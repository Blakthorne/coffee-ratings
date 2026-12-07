// Slows down password guessing. There is one person and one password, so the count is
// global: after three wrong tries in a row, each further try must wait twice as long as
// the last (2 s, 4 s, 8 s … up to five minutes). A right password resets it.
import type { Clock } from '../time/time.ts';

export class LoginThrottle {
  private failures = 0;
  private notBefore = 0;

  private readonly clock: Clock;

  constructor(clock: Clock) {
    this.clock = clock;
  }

  private nowMs(): number {
    return this.clock.now().epochMilliseconds;
  }

  /** Seconds left to wait, or 0 when a try is allowed now. */
  waitSeconds(): number {
    return Math.max(0, Math.ceil((this.notBefore - this.nowMs()) / 1000));
  }

  fail(): void {
    this.failures += 1;
    if (this.failures > 3) {
      const delay = Math.min(300, 2 ** (this.failures - 3));
      this.notBefore = this.nowMs() + delay * 1000;
    }
  }

  succeed(): void {
    this.failures = 0;
    this.notBefore = 0;
  }
}

export function tooManyTries(wait: number): string {
  return `Too many tries in a row. Give it ${wait === 1 ? 'a second' : `${wait} seconds`} and try again.`;
}
