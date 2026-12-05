export type TickFn = (time: number, dt: number) => void;

/** Single rAF loop; pauses with the tab and clamps dt so nothing jumps. */
export class Ticker {
  time = 0;
  private subscribers = new Set<TickFn>();
  private last = 0;
  private raf = 0;
  private running = false;

  constructor(private maxDelta = 1 / 20) {
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  add(fn: TickFn) {
    this.subscribers.add(fn);
    return () => this.subscribers.delete(fn);
  }

  start() {
    this.running = true;
    this.resume();
  }

  stop() {
    this.running = false;
    this.pause();
  }

  destroy() {
    this.stop();
    this.subscribers.clear();
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private resume() {
    if (this.raf || !this.running) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private pause() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private onVisibility = () => (document.hidden ? this.pause() : this.resume());

  private loop = (now: number) => {
    const dt = Math.min((now - this.last) / 1000, this.maxDelta);
    this.last = now;
    this.time += dt;
    for (const fn of this.subscribers) fn(this.time, dt);
    this.raf = requestAnimationFrame(this.loop);
  };
}
