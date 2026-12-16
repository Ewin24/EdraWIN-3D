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
  generator: 'primitive' | 'composition' | 'landscape';
  params: Record<string, number | string | boolean>;
  transform: { position: Vec3; rotation: Vec3; scale: Vec3 };
  material: { color: string; roughness: number };
};
export type KeyLight = { azimuth: number; elevation: number; intensity: number; kelvin: number };
export type Lights = {
  key: KeyLight;
  ambient: number;
  fill: number;
  shadows: { enabled: boolean; softness: number; mapSize: 512 | 1024 | 2048 | 4096 };
};
export type CameraState = {
  type: 'perspective' | 'orthographic';
  focalMm: number;
  position: Vec3;
  target: Vec3;
};
export type RenderMode = 'pbr' | 'flat' | 'values' | 'notan' | 'lines';
export type RenderState = {
  mode: RenderMode;
  valueSteps: number;
  outlines: boolean;
  outlineWidth: number;
};
export type Environment = {
  ground: boolean;
  groundColor: string;
  groundRoughness: number;
  background: string;
};
export type Aids = { grid: 'none' | '3x3' | '4x4' | 'custom'; gridCustom: [number, number] };
export type Scene = {
  version: 1;
  seed: number;
  objects: SceneObject[];
  lights: Lights;
  camera: CameraState;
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
    },
    camera: { type: 'perspective', focalMm: 50, position: [4, 3, 6], target: [0, 1, 0] },
    render: { mode: 'pbr', valueSteps: 5, outlines: false, outlineWidth: 2 },
    environment: {
      ground: true,
      groundColor: '#8a8a8a',
      groundRoughness: 0.9,
      background: '#e8e8e8',
    },
    aids: { grid: 'none', gridCustom: [3, 3] },
  };
}
