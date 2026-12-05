import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { RendererConfig, CameraConfig } from '../../../config/gallery';

/** Renderer, scene and camera; resizing and adaptive resolution. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(35, 1, 0.1, 100);
  private pixelRatio: number;
  private width = 1;
  private height = 1;
  private perf = { frames: 0, total: 0, cooldown: 2 };

  constructor(canvas: HTMLCanvasElement, private config: RendererConfig) {
    this.renderer = new WebGLRenderer({ canvas, antialias: config.antialias, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(config.background, 1);
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, config.maxPixelRatio);
  }

  setCamera({ fov, near, far }: CameraConfig) {
    Object.assign(this.camera, { fov, near, far });
    this.camera.updateProjectionMatrix();
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  /** Steps pixel ratio down if the frame budget is consistently missed. */
  monitor(dt: number) {
    if (!this.config.adaptiveResolution) return;
    const p = this.perf;
    if (p.cooldown > 0) {
      p.cooldown -= dt;
      return;
    }
    p.frames++;
    p.total += dt;
    if (p.frames < 120) return;
    const avg = p.total / p.frames;
    p.frames = 0;
    p.total = 0;
    if (avg > 1 / 45 && this.pixelRatio > this.config.minPixelRatio) {
      this.pixelRatio = Math.max(this.config.minPixelRatio, this.pixelRatio - 0.25);
      this.resize(this.width, this.height);
      p.cooldown = 2;
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
