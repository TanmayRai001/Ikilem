import type { MotionDriver } from './MotionState';

/**
 * RESERVED — not registered. The scroll experience will be specified in a
 * later phase. A scroll driver maps scroll progress (0..1) onto channels:
 *
 *   motion.set('travelOffset', progress * range);
 *   motion.set('cameraZ', progress * -4);
 *   motion.set('panelScale', 1 + progress * 0.3);
 *   motion.set('panelRotation', progress * 0.4);
 *   motion.set('depth', 1 - progress * 0.5);
 *   motion.set('section', progress);   // drives the hand-off to the next section
 */
export class ScrollDriver implements MotionDriver {
  enabled = false;
  update() {}
}
