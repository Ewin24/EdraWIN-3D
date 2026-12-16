import { Canvas } from '@react-three/fiber';
import { useSceneStore } from './state/store';

// Placeholder viewport: another task replaces this.
export default function App() {
  const objects = useSceneStore((s) => s.scene.objects);
  return (
    <Canvas camera={{ position: [4, 3, 6], fov: 50 }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 2]} />
      {objects.map((o) => (
        <mesh key={o.id} position={o.transform.position} scale={o.transform.scale}>
          <sphereGeometry />
          <meshStandardMaterial color={o.material.color} />
        </mesh>
      ))}
    </Canvas>
  );
}
