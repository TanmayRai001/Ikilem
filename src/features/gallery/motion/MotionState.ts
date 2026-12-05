import { damp } from '../core/utils';

/**
 * Shared, damped animation channels. The gallery and camera only read them;
 * drivers (autoplay now, scroll later) only write targets.
 */
export const CHANNELS = {
  velocity: 0,
  travelOffset: 0,
  cameraX: 0,
  cameraY: 0,
  cameraZ: 0,
  cameraTargetX: 0,
  cameraTargetY: 0,
  panelScale: 1,
  panelRotation: 0,
  depth: 1,
  /** 0..1 progress of a transition into the next section. */
  section: 0,
} as const;

export type Channel = keyof typeof CHANNELS;

export interface MotionDriver {
  enabled: boolean;
  attach?(motion: MotionState): void;
  update(time: number, dt: number, motion: MotionState): void;
  dispose?(): void;
}

interface ChannelState {
  value: number;
  target: number;
  damping: number | null;
}

export class MotionState {
  travel = 0;
  private channels = {} as Record<Channel, ChannelState>;
  private drivers: MotionDriver[] = [];

  constructor(private damping = 4) {
    for (const [name, value] of Object.entries(CHANNELS)) {
      this.channels[name as Channel] = { value, target: value, damping: null };
    }
  }

  get(name: Channel) {
    return this.channels[name].value;
  }

  set(name: Channel, target: number, damping?: number) {
    const ch = this.channels[name];
    ch.target = target;
    if (damping !== undefined) ch.damping = damping;
  }

  snap(name: Channel, value: number) {
    const ch = this.channels[name];
    ch.value = ch.target = value;
  }

  addDriver<T extends MotionDriver>(driver: T): T {
    this.drivers.push(driver);
    driver.attach?.(this);
    return driver;
  }

  /** Total distance travelled along the gallery path. */
  get position() {
    return this.travel + this.channels.travelOffset.value;
  }

  update(time: number, dt: number) {
    for (const d of this.drivers) if (d.enabled) d.update(time, dt, this);
    for (const ch of Object.values(this.channels)) ch.value = damp(ch.value, ch.target, ch.damping ?? this.damping, dt);
    this.travel += this.channels.velocity.value * dt;
  }

  dispose() {
    this.drivers.forEach((d) => d.dispose?.());
    this.drivers = [];
  }
}
