import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

/** Binary glTF of meshes only: helpers, gizmos, lights and cameras are dropped from a clone. */
export async function exportGlb(scene: THREE.Scene, name = 'scene'): Promise<void> {
  const root = new THREE.Group();
  const keep = (o: THREE.Object3D, into: THREE.Object3D) => {
    for (const c of o.children) {
      if (c.type.includes('Helper') || c.type.includes('Controls')) continue;
      const isMesh = (c as THREE.Mesh).isMesh || (c as THREE.InstancedMesh).isInstancedMesh;
      const copy = isMesh ? c.clone(false) : new THREE.Group();
      copy.position.copy(c.position);
      copy.quaternion.copy(c.quaternion);
      copy.scale.copy(c.scale);
      copy.visible = c.visible;
      keep(c, copy);
      if (isMesh || copy.children.length) into.add(copy);
    }
  };
  keep(scene, root);
  const glb = (await new GLTFExporter().parseAsync(root, { binary: true })) as ArrayBuffer;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
  a.download = `${name}.glb`;
  a.click();
  URL.revokeObjectURL(a.href);
}
