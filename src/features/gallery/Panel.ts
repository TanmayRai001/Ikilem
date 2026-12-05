import { CanvasTexture, Group, LinearFilter, Mesh, MeshBasicMaterial, ShaderMaterial, type PlaneGeometry, type Texture, type IUniform } from 'three';
import vertexShader from './shaders/panel.vert.glsl?raw';
import fragmentShader from './shaders/panel.frag.glsl?raw';
import type { GalleryImage } from '../../config/images';
import type { LabelConfig } from '../../config/gallery';

export interface PanelTraits {
  width: number;
  height: number;
  y: number;
  lateral: number;
  depth: number;
  rotation: number;
}

/** One floating photographic panel: image plane + tiny index label. */
export class Panel {
  readonly group = new Group();
  readonly material: ShaderMaterial;
  readonly mesh: Mesh;
  traits: PanelTraits;
  private label: Mesh<PlaneGeometry, MeshBasicMaterial> | null = null;
  private labelOpacity = 0;
  private loadedAt: number | undefined;

  constructor(
    readonly image: GalleryImage,
    readonly index: number,
    geometry: PlaneGeometry,
    sharedUniforms: Record<string, IUniform>,
    traits: PanelTraits,
    labels: LabelConfig,
  ) {
    this.traits = traits;
    this.material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        ...sharedUniforms,
        uMap: { value: null },
        uImageAspect: { value: 2 / 3 },
        uPlaneAspect: { value: 1 },
        uFade: { value: 0 },
        uLoaded: { value: 0 },
        uParallax: { value: 0 },
      },
    });
    this.mesh = new Mesh(geometry, this.material);
    this.group.add(this.mesh);
    if (labels.enabled) this.createLabel(geometry, labels);
  }

  private createLabel(geometry: PlaneGeometry, { size, opacity }: LabelConfig) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 48;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ece6da';
    ctx.font = '500 34px "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.index + 1).padStart(2, '0'), 2, 26);
    const tex = new CanvasTexture(canvas);
    tex.minFilter = LinearFilter;
    tex.generateMipmaps = false;
    this.label = new Mesh(geometry, new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity }));
    this.label.scale.set(size * 2, size, 1);
    this.labelOpacity = opacity;
    this.group.add(this.label);
  }

  setTexture(texture: Texture) {
    const img = texture.image as { width: number; height: number };
    this.material.uniforms.uMap.value = texture;
    this.material.uniforms.uImageAspect.value = img.width / img.height;
    this.loadedAt = performance.now();
  }

  setSize(width: number, height: number, labelOffset: [number, number]) {
    this.mesh.scale.set(width, height, 1);
    this.material.uniforms.uPlaneAspect.value = width / height;
    if (this.label) {
      const s = this.label.scale;
      this.label.position.set(-width / 2 + s.x / 2 + labelOffset[0], height / 2 + labelOffset[1], 0);
    }
  }

  setFade(fade: number) {
    this.material.uniforms.uFade.value = fade;
    if (this.label) this.label.material.opacity = this.labelOpacity * fade * this.material.uniforms.uLoaded.value;
    this.group.visible = fade > 0.002;
  }

  updateLoad(now: number) {
    if (this.loadedAt === undefined) return;
    const u = this.material.uniforms.uLoaded;
    if (u.value < 1) u.value = Math.min(1, (now - this.loadedAt) / 700);
  }

  dispose() {
    (this.material.uniforms.uMap.value as Texture | null)?.dispose();
    this.material.dispose();
    if (this.label) {
      this.label.material.map?.dispose();
      this.label.material.dispose();
    }
  }
}
