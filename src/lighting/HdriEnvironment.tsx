import { Environment } from '@react-three/drei';

/** Lazy-loaded so drei's environment loader stays out of the initial bundle. */
export default function HdriEnvironment({ name, intensity, background }: { name: string; intensity: number; background: boolean }) {
  return <Environment files={`${import.meta.env.BASE_URL}hdri/${name}_1k.hdr`} background={background} environmentIntensity={intensity} backgroundIntensity={intensity} />;
}
