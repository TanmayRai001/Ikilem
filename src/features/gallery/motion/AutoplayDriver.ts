import type { MotionDriver, MotionState } from './MotionState';
import type { MotionConfig } from '../../../config/gallery';

/** Continuous cinematic drift: base speed plus a slow periodic breath. */
export class AutoplayDriver implements MotionDriver {
  enabled = true;
  private factor = 1;
  private mq = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private config: MotionConfig) {
    this.applyPreference();
    this.mq.addEventListener('change', this.applyPreference);
  }

  setConfig(config: MotionConfig) {
    this.config = config;
  }

  attach(motion: MotionState) {
    motion.snap('velocity', this.config.speed * this.factor);
  }

  update(time: number, _dt: number, motion: MotionState) {
    const { amount, period } = this.config.breathe;
    const breath = 1 + amount * Math.sin((time / period) * Math.PI * 2);
    motion.set('velocity', this.config.speed * breath * this.factor);
  }

  dispose() {
    this.mq.removeEventListener('change', this.applyPreference);
  }

  private applyPreference = () => {
    this.factor = this.mq.matches ? this.config.reducedMotionFactor : 1;
  };
}
