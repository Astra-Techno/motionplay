/**
 * A value that changes only when the new one has stayed for a while. A phone in a dark room sends
 * few, noisy readings; without this every odd one would show on the TV as a jump. Pure.
 */
export class Steady<T> {
  value: T | null = null;
  private next: T | null = null;
  private since = 0;

  constructor(private readonly holdMs: number) {}

  /** `ms` since the last call. The first value counts at once. */
  update(now: T, ms: number): T {
    if (this.value === null || now === this.value) {
      this.next = null;
      return (this.value = now);
    }
    if (now !== this.next) {
      this.next = now;
      this.since = 0;
    } else this.since += ms;
    if (this.since < this.holdMs) return this.value;
    this.next = null;
    return (this.value = now);
  }
}
