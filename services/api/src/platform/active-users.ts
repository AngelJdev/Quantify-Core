import { createHmac, randomBytes } from 'node:crypto';

/** Ephemeral per-process activity. Never exported as identities or labels. */
export class ActiveUsers {
  private readonly key = randomBytes(32);
  private readonly seen = new Map<string, number>();
  readonly windowMs = 300_000;
  readonly capacity = 10_000;
  constructor(private readonly now = () => performance.now()) {}
  count() {
    const cutoff = this.now() - this.windowMs;
    for (const [key, lastSeen] of this.seen) if (lastSeen <= cutoff) this.seen.delete(key);
    return this.seen.size;
  }
  observe(owner: string): boolean {
    const key = createHmac('sha256', this.key).update(owner).digest('hex');
    if (!this.seen.has(key) && this.seen.size >= this.capacity) {
      this.count();
      if (this.seen.size >= this.capacity) return false;
    }
    this.seen.set(key, this.now());
    return true;
  }
}
