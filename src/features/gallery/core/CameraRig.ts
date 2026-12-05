import { Vector3, type PerspectiveCamera } from 'three';
import type { CameraConfig } from '../../../config/gallery';
import type { MotionState } from '../motion/MotionState';

const TAU = Math.PI * 2;

/** Camera = config + slow periodic sway + motion-channel offsets. */
export class CameraRig {
  private base = new Vector3();
  private target = new Vector3();
  private pos = new Vector3();
  private look = new Vector3();
  private config!: CameraConfig;

  constructor(private camera: PerspectiveCamera) {}

  applyConfig(config: CameraConfig) {
    this.config = config;
    this.base.fromArray(config.position);
    this.target.fromArray(config.target);
  }

  update(time: number, motion: MotionState) {
    const { sway } = this.config;
    const [p0, p1, p2] = sway.periods;
    const s0 = Math.sin((time / p0) * TAU);
    const s1 = Math.sin((time / p1) * TAU + 1.3);
    const s2 = Math.sin((time / p2) * TAU + 2.1);
    this.pos.set(
      this.base.x + sway.position[0] * s0 + motion.get('cameraX'),
      this.base.y + sway.position[1] * s1 + motion.get('cameraY'),
      this.base.z + sway.position[2] * s2 + motion.get('cameraZ'),
    );
    this.look.set(
      this.target.x + sway.target[0] * s1 + motion.get('cameraTargetX'),
      this.target.y + sway.target[1] * s2 + motion.get('cameraTargetY'),
      this.target.z,
    );
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
  }
}
