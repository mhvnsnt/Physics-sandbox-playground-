import React from 'react';
import { RigidBody } from '@react-three/rapier';
import { useLabStore } from './labStore';
import { FRACTURE_TARGET_POS } from './FractureLabPanel';

/**
 * Renders CSG cut results as fixed trimesh colliders (stacked along +Z)
 * so thrown projectiles can smash the cut pieces.
 */
export default function FractureResults() {
  const fractureResults = useLabStore((s) => s.fractureResults);
  if (fractureResults.length === 0) return null;
  return (
    <group>
      {fractureResults.map((r, i) => (
        <RigidBody
          key={r.id}
          type="fixed"
          colliders="trimesh"
          position={[
            FRACTURE_TARGET_POS[0],
            FRACTURE_TARGET_POS[1],
            FRACTURE_TARGET_POS[2] + i * 3.5,
          ]}
        >
          <mesh geometry={r.geometry} castShadow receiveShadow>
            <meshStandardMaterial color="#fb923c" roughness={0.6} metalness={0.1} />
          </mesh>
        </RigidBody>
      ))}
    </group>
  );
}
