/** Every visual / motion parameter of the landing gallery. */
type V3 = [number, number, number];

export interface RendererConfig { background: number; antialias: boolean; maxPixelRatio: number; minPixelRatio: number; adaptiveResolution: boolean }
export interface CameraConfig { fov: number; near: number; far: number; position: V3; target: V3; sway: { position: V3; target: V3; periods: V3 } }
export interface PathConfig { origin: V3; direction: V3; spacing: number; bend: V3; bendBreath: [number, number] }
export interface PanelConfig { baseHeight: number; aspect: number; widthRange: [number, number]; heightRange: [number, number]; offsetY: number; offsetLateral: number; depthJitter: number; rotationY: number; rotationJitter: number; seed: number }
export interface LabelConfig { enabled: boolean; size: number; opacity: number; offset: [number, number] }
export interface GradeConfig { exposure: number; contrast: number; saturation: number; gamma: number; shadowTint: V3; highlightTint: V3; vignette: number }
export interface MotionConfig { speed: number; breathe: { amount: number; period: number }; damping: number; reducedMotionFactor: number }

export interface GalleryConfig {
  renderer: RendererConfig;
  camera: CameraConfig;
  path: PathConfig;
  panel: PanelConfig;
  fade: { far: number; near: number };
  innerParallax: number;
  labels: LabelConfig;
  grade: GradeConfig;
  motion: MotionConfig;
}

export interface ResponsiveOverride { maxAspect: number; overrides: DeepPartial<GalleryConfig> }
type DeepPartial<T> = { [K in keyof T]?: T[K] extends number[] ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K] };

export const galleryConfig: GalleryConfig = {
  renderer: { background: 0x000000, antialias: true, maxPixelRatio: 2, minPixelRatio: 1, adaptiveResolution: true },
  camera: {
    fov: 34, near: 0.1, far: 90,
    position: [0, 0, 8],
    target: [0, 0, 0],
    sway: { position: [0.35, 0.22, 0.4], target: [0.25, 0.18, 0], periods: [29, 37, 43] },
  },
  // Panels travel along a line from `origin` (near, off-screen lower-left)
  // in `direction` (far, upper-right). Length = panel count * spacing.
  path: {
    origin: [-4.6, -2.3, 4.0],
    direction: [0.74, 0.21, -0.62],
    spacing: 1.5,
    bend: [0, 0.45, 0],
    bendBreath: [0.5, 47],
  },
  panel: {
    baseHeight: 1.8, aspect: 0.6,
    widthRange: [0.85, 1.3], heightRange: [0.82, 1.12],
    offsetY: 0.32, offsetLateral: 0.22, depthJitter: 0.45,
    rotationY: -0.3, rotationJitter: 0.06, seed: 11,
  },
  fade: { far: 0.1, near: 0 },
  innerParallax: 0.08,
  labels: { enabled: true, size: 0.07, opacity: 0.7, offset: [0, 0.13] },
  // Photos are pre-graded (scripts/grade-photos.sh); this is only a light
  // in-scene finish so panels sit in the black environment.
  grade: {
    exposure: 0.94, contrast: 1.04, saturation: 0.95, gamma: 1.1,
    shadowTint: [0.01, 0.008, 0.0], highlightTint: [0.02, 0.012, -0.005], vignette: 0.45,
  },
  motion: { speed: 0.62, breathe: { amount: 0.3, period: 14 }, damping: 4, reducedMotionFactor: 0.12 },
};

export const galleryResponsive: ResponsiveOverride[] = [
  {
    maxAspect: 0.8,
    overrides: {
      camera: { fov: 52, position: [0, 0, 8.5], target: [0.9, -0.5, 0] },
      path: { origin: [-2.8, -5.6, 3.4], direction: [0.55, 0.4, -0.72] },
      panel: { baseHeight: 1.7 },
    },
  },
  { maxAspect: 1.3, overrides: { camera: { fov: 40 } } },
];
