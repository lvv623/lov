/** Token-Bucket: `size` Anfragen auf einmal, danach `rate` pro Sekunde. */
export class Bucket {
  private n: number;
  private at = Date.now();
  constructor(readonly size: number, readonly rate: number) {
    this.n = size;
  }
  take(cost = 1): boolean {
    const now = Date.now();
    this.n = Math.min(this.size, this.n + ((now - this.at) / 1000) * this.rate);
    this.at = now;
    if (this.n < cost) return false;
    this.n -= cost;
    return true;
  }
  get idle() {
    return this.n + ((Date.now() - this.at) / 1000) * this.rate >= this.size;
  }
}
/** Ein Bucket je Schlüssel (z. B. IP-Adresse), volle werden aufgeräumt. */
export class Limiter {
  private m = new Map<string, Bucket>();
  constructor(readonly size: number, readonly rate: number) {}
  take(key: string): boolean {
    if (this.m.size > 5000) for (const [k, b] of this.m) if (b.idle) this.m.delete(k);
    let b = this.m.get(key);
    if (!b) this.m.set(key, (b = new Bucket(this.size, this.rate)));
    return b.take();
  }
}
