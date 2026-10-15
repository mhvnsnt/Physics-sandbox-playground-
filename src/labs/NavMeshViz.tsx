import React from 'react';
import { useLabStore } from './labStore';

/** Wireframe overlay of the baked navmesh, floating just above the ground. */
export default function NavMeshViz() {
  const navmeshGeometry = useLabStore((s) => s.navmeshGeometry);
  if (!navmeshGeometry) return null;
  return (
    <mesh geometry={navmeshGeometry} position={[0, 0.06, 0]}>
      <meshBasicMaterial color="#2dd4bf" wireframe transparent opacity={0.55} depthWrite={false} />
    </mesh>
  );
}
