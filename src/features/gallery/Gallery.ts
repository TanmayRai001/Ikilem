import { Group, PlaneGeometry, TextureLoader, Vector3, type IUniform } from 'three';
import { Panel, type PanelTraits } from './Panel';
import { lerp, mod, seededRandom, smoothstep } from './core/utils';
import type { Stage } from './core/Stage';
import type { MotionState } from './motion/MotionState';
import type { GalleryConfig } from '../../config/gallery';
import type { GalleryImage } from '../../config/images';

const TAU = Math.PI * 2;

/**
 * Endless 3D gallery. Panels sit evenly along a path and advance with
 * MotionState.position; positions wrap modulo the path length. The wrap
 * happens off-screen at the near end and panels re-enter off-screen/faded at
 * the far end, so the loop never visibly resets.
 */
export class Gallery {
  readonly group = new Group();
  private geometry = new PlaneGeometry(1, 1);
  private panels: Panel[] = [];
  private near = new Vector3();
  private far = new Vector3();
  private bend = new Vector3();
  private config!: GalleryConfig;
  private traits: PanelTraits[] = [];
  private disposed = false;
  private shared: Record<string, IUniform> = {
    uExposure: { value: 1 }, uContrast: { value: 1 }, uSaturation: { value: 1 }, uGamma: { value: 1 },
    uShadowTint: { value: new Vector3() }, uHighlightTint: { value: new Vector3() },
    uVignette: { value: 0 }, uParallaxAmount: { value: 0 },
  };

  constructor(private stage: Stage, private images: GalleryImage[], config: GalleryConfig) {
    this.applyConfig(config);
    images.forEach((image, i) => {
      const panel = new Panel(image, i, this.geometry, this.shared, this.traits[i], config.labels);
      this.panels.push(panel);
      this.group.add(panel.group);
    });
    stage.scene.add(this.group);
  }

  applyConfig(config: GalleryConfig) {
    this.config = config;
    const { path, grade, innerParallax } = config;
    this.near.fromArray(path.origin);
    this.far.fromArray(path.direction).normalize().multiplyScalar(this.images.length * path.spacing).add(this.near);
    this.bend.fromArray(path.bend);
    const u = this.shared;
    u.uExposure.value = grade.exposure;
    u.uContrast.value = grade.contrast;
    u.uSaturation.value = grade.saturation;
    u.uGamma.value = grade.gamma;
    (u.uShadowTint.value as Vector3).fromArray(grade.shadowTint);
    (u.uHighlightTint.value as Vector3).fromArray(grade.highlightTint);
    u.uVignette.value = grade.vignette;
    u.uParallaxAmount.value = innerParallax;

    const p = config.panel;
    const rand = seededRandom(p.seed);
    const range = ([a, b]: [number, number]) => lerp(a, b, rand());
    this.traits = this.images.map(() => ({
      width: range(p.widthRange),
      height: range(p.heightRange),
      y: (rand() * 2 - 1) * p.offsetY,
      lateral: (rand() * 2 - 1) * p.offsetLateral,
      depth: (rand() * 2 - 1) * p.depthJitter,
      rotation: (rand() * 2 - 1) * p.rotationJitter,
    }));
    this.panels.forEach((panel, i) => (panel.traits = this.traits[i]));
  }

  /** Loads textures with limited concurrency, panels nearest the visible zone first. */
  load(concurrency = 4) {
    const loader = new TextureLoader();
    const renderer = this.stage.renderer;
    const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const n = this.panels.length;
    const queue = [...this.panels].sort((a, b) => Math.abs(a.index / n - 0.2) - Math.abs(b.index / n - 0.2));
    const next = async (): Promise<void> => {
      const panel = queue.shift();
      if (!panel || this.disposed) return;
      try {
        const texture = await loader.loadAsync(panel.image.url);
        if (this.disposed) {
          texture.dispose();
          return;
        }
        texture.anisotropy = anisotropy;
        renderer.initTexture(texture);
        panel.setTexture(texture);
      } catch (err) {
        console.warn(`[gallery] failed to load ${panel.image.url}`, err);
      }
      return next();
    };
    return Promise.all(Array.from({ length: concurrency }, next));
  }

  update(time: number, motion: MotionState) {
    const { path, panel: pc, fade, labels } = this.config;
    const count = this.panels.length;
    const length = count * path.spacing;
    const position = motion.position;
    const depth = motion.get('depth');
    const scale = motion.get('panelScale');
    const extraRot = motion.get('panelRotation');
    const [breathAmt, breathPeriod] = path.bendBreath;
    const bendK = 1 + breathAmt * Math.sin((time / breathPeriod) * TAU);
    const now = performance.now();
    const { near, far, bend } = this;

    for (let i = 0; i < count; i++) {
      const panel = this.panels[i];
      const tr = panel.traits;
      const t = mod(i * path.spacing - position, length) / length; // 0 near .. 1 far
      const arc = Math.sin(Math.PI * t) * bendK;
      panel.group.position.set(
        lerp(near.x, far.x, t) + bend.x * arc + tr.lateral,
        lerp(near.y, far.y, t) + bend.y * arc + tr.y,
        lerp(near.z, near.z + (far.z - near.z) * depth, t) + bend.z * arc + tr.depth,
      );
      panel.group.rotation.y = pc.rotationY + tr.rotation + extraRot;
      panel.setSize(pc.baseHeight * pc.aspect * tr.width * scale, pc.baseHeight * tr.height * scale, labels.offset);
      let f = smoothstep(1, 1 - fade.far, t);
      if (fade.near > 0) f *= smoothstep(0, fade.near, t);
      panel.updateLoad(now);
      panel.setFade(f);
      panel.material.uniforms.uParallax.value = t - 0.5;
    }
  }

  dispose() {
    this.disposed = true;
    this.panels.forEach((p) => p.dispose());
    this.geometry.dispose();
    this.stage.scene.remove(this.group);
  }
}
