import { Stage } from './core/Stage';
import { Ticker } from './core/Ticker';
import { CameraRig } from './core/CameraRig';
import { deepMerge } from './core/utils';
import { Gallery } from './Gallery';
import { MotionState } from './motion/MotionState';
import { AutoplayDriver } from './motion/AutoplayDriver';
import type { GalleryConfig, ResponsiveOverride } from '../../config/gallery';
import type { GalleryImage } from '../../config/images';

export interface GalleryHandle {
  motion: MotionState;
  dispose(): void;
}

function resolve(base: GalleryConfig, responsive: ResponsiveOverride[], aspect: number) {
  const match = responsive.find((r) => aspect <= r.maxAspect);
  return { config: match ? deepMerge(base, match.overrides) : base, key: match ? String(match.maxAspect) : 'default' };
}

/**
 * Framework-agnostic entry point: mounts the gallery into a canvas and returns
 * a handle. Everything it creates is released by `dispose()`.
 */
export function createGallery(
  canvas: HTMLCanvasElement,
  container: HTMLElement,
  images: GalleryImage[],
  base: GalleryConfig,
  responsive: ResponsiveOverride[],
): GalleryHandle {
  const aspect = () => container.clientWidth / Math.max(1, container.clientHeight);
  let { config, key } = resolve(base, responsive, aspect());

  const stage = new Stage(canvas, config.renderer);
  const rig = new CameraRig(stage.camera);
  const motion = new MotionState(config.motion.damping);
  const autoplay = motion.addDriver(new AutoplayDriver(config.motion));
  const gallery = new Gallery(stage, images, config);
  const ticker = new Ticker();

  const applyCamera = () => {
    stage.setCamera(config.camera);
    rig.applyConfig(config.camera);
  };
  applyCamera();

  const onResize = () => {
    const next = resolve(base, responsive, aspect());
    if (next.key !== key) {
      ({ config, key } = next);
      gallery.applyConfig(config);
      autoplay.setConfig(config.motion);
      applyCamera();
    }
    stage.resize(container.clientWidth, container.clientHeight);
  };
  const observer = new ResizeObserver(onResize);
  observer.observe(container);
  onResize();

  ticker.add((time, dt) => {
    motion.update(time, dt);
    rig.update(time, motion);
    gallery.update(time, motion);
    stage.render();
    stage.monitor(dt);
  });
  void gallery.load();
  ticker.start();

  return {
    motion,
    dispose() {
      ticker.destroy();
      observer.disconnect();
      motion.dispose();
      gallery.dispose();
      stage.dispose();
    },
  };
}
