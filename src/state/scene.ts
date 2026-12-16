export type Vec3 = [number, number, number];
export type PrimitiveKind =
  | 'sphere'
  | 'cube'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'pyramid'
  | 'prism'
  | 'capsule'
  | 'plane'
  | 'hemisphere';
export type SceneObject = {
  id: string;
  generator: 'primitive' | 'composition' | 'landscape' | 'world' | 'head' | 'organic' | 'lathe' | 'csg' | 'creature';
  params: Record<string, number | string | boolean>;
  transform: { position: Vec3; rotation: Vec3; scale: Vec3 };
  material: { color: string; roughness: number };
  name?: string;
  hidden?: boolean;
  locked?: boolean;
};
export type KeyLight = { azimuth: number; elevation: number; intensity: number; kelvin: number };
export type ExtraLight = {
  id: string;
  type: 'point' | 'spot' | 'rim';
  color: string;
  intensity: number;
  position: Vec3;
  angle: number; // spot cone, degrees
  penumbra: number; // 0-1
};
export type Lights = {
  key: KeyLight;
  ambient: number;
  fill: number;
  shadows: { enabled: boolean; softness: number; mapSize: 512 | 1024 | 2048 | 4096 };
  extra: ExtraLight[];
  preset: string; // '' = custom
  sun: { enabled: boolean; hour: number }; // hour 0-24 drives key light when enabled
  hdri?: string; // '' = none; file base name under /hdri
  hdriIntensity?: number;
  hdriBackground?: boolean;
};
export type CameraState = {
  type: 'perspective' | 'orthographic';
  focalMm: number;
  position: Vec3;
  target: Vec3;
  near: number;
  far: number;
  frame: 'none' | 'a4' | 'a5' | 'letter' | 'square' | '16:9';
  frameLandscape: boolean;
  frameMargin: number; // fraction 0-0.2
  section: { enabled: boolean; axis: 'x' | 'y' | 'z'; offset: number };
};
export type SavedCamera = { name: string } & Pick<CameraState, 'type' | 'focalMm' | 'position' | 'target'>;
export type RenderMode = 'pbr' | 'flat' | 'values' | 'notan' | 'lines' | 'hatching' | 'charcoal';
export type RenderState = {
  mode: RenderMode;
  valueSteps: number;
  outlines: boolean;
  outlineWidth: number;
  wireframe: boolean;
  constructionLines: boolean;
  falseColor: boolean;
  ao: boolean;
  hatchDensity?: number; // lines per unit, 1-10
  hatchWidth?: number; // 0.1-1
};
export type Environment = {
  ground: boolean;
  groundColor: string;
  groundRoughness: number;
  background: string;
  backgroundMode: 'color' | 'gradient' | 'sky';
  backgroundTop: string;
  fog: { enabled: boolean; density: number; color: string };
};
export type Aids = {
  grid: 'none' | '3x3' | '4x4' | 'custom';
  gridCustom: [number, number];
  horizon: boolean;
  mirror: boolean;
  valuePicker: boolean;
};
export type Scene = {
  version: 1;
  seed: number;
  objects: SceneObject[];
  lights: Lights;
  camera: CameraState;
  cameras: SavedCamera[];
  render: RenderState;
  environment: Environment;
  aids: Aids;
};

export const SCENE_VERSION = 1;

export function defaultScene(): Scene {
  return {
    version: SCENE_VERSION,
    seed: 1,
    objects: [
      {
        id: 'sphere-1',
        generator: 'primitive',
        params: { kind: 'sphere', radius: 1, segments: 32 },
        transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
        material: { color: '#c8c8c8', roughness: 0.6 },
      },
    ],
    lights: {
      key: { azimuth: 45, elevation: 35, intensity: 3, kelvin: 5500 },
      ambient: 0.3,
      fill: 0.2,
      shadows: { enabled: true, softness: 0.5, mapSize: 2048 },
      extra: [],
      preset: '',
      sun: { enabled: false, hour: 15 },
      hdri: '',
      hdriIntensity: 1,
      hdriBackground: false,
    },
    camera: {
      type: 'perspective',
      focalMm: 50,
      position: [4, 3, 6],
      target: [0, 1, 0],
      near: 0.1,
      far: 1000,
      frame: 'none',
      frameLandscape: false,
      frameMargin: 0.05,
      section: { enabled: false, axis: 'x', offset: 0 },
    },
    cameras: [],
    render: {
      mode: 'pbr',
      valueSteps: 5,
      outlines: false,
      outlineWidth: 2,
      wireframe: false,
      constructionLines: false,
      falseColor: false,
      ao: false,
      hatchDensity: 4,
      hatchWidth: 0.4,
    },
    environment: {
      ground: true,
      groundColor: '#8a8a8a',
      groundRoughness: 0.9,
      background: '#e8e8e8',
      backgroundMode: 'color',
      backgroundTop: '#9ec5ff',
      fog: { enabled: false, density: 0.02, color: '#d8dde3' },
    },
    aids: { grid: 'none', gridCustom: [3, 3], horizon: false, mirror: false, valuePicker: false },
  };
}

const isPlain = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function mergeDefaults(def: unknown, val: unknown): unknown {
  if (val === undefined) return def;
  if (isPlain(def) && isPlain(val)) {
    const out: Record<string, unknown> = { ...val };
    for (const k of Object.keys(def)) out[k] = mergeDefaults(def[k], val[k]);
    return out;
  }
  return val;
}

/**
 * Fills fields added after a scene was saved (old URLs, IndexedDB, KV) with defaults.
 * Objects missing transform/material get defaults too, so the renderer never sees holes.
 */
export function normalizeScene(input: Record<string, unknown>): Scene {
  const def = defaultScene();
  const s = mergeDefaults({ ...def, objects: [] }, input) as Scene;
  const base = def.objects[0];
  s.objects = (Array.isArray(input.objects) ? input.objects : [])
    .filter(isPlain)
    .map((o, i) => ({
      ...(mergeDefaults({ ...base, id: `obj-${i}` }, o) as SceneObject),
      params: isPlain(o.params) ? (o.params as SceneObject['params']) : {},
    }));
  return s;
}
