import React from 'react';
import { AbstractRigidBody } from '../physics/AbstractRigidBody';
import { useSandboxStore } from '../store';

export function PhysicsBenchmarkScene() {
  const showBenchmarkScene = useSandboxStore((state) => state.showBenchmarkScene);

  if (!showBenchmarkScene) {
    return null;
  }

  return (
    <group position={[0, 0, -5]}>
      {/* Elevated test pedestal to prevent any coplanar z-fighting with the main canonical ground */}
      <AbstractRigidBody id="bench_ground" type="fixed" shape="box" args={[10, 0.2, 10]} position={[0, 0.1, 0]}>
        <mesh receiveShadow userData={{ isBenchmarkObject: true }}>
          <boxGeometry args={[10, 0.2, 10]} />
          <meshStandardMaterial color="#64748b" roughness={0.7} />
        </mesh>
      </AbstractRigidBody>

      <AbstractRigidBody id="bench_box1" type="dynamic" shape="box" args={[1, 1, 1]} position={[0, 5, 0]} mass={1}>
        <mesh castShadow userData={{ isBenchmarkObject: true }}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="orange" roughness={0.4} />
        </mesh>
      </AbstractRigidBody>
      
      <AbstractRigidBody id="bench_box2" type="dynamic" shape="box" args={[1, 1, 1]} position={[0.2, 8, 0.1]} mass={1}>
        <mesh castShadow userData={{ isBenchmarkObject: true }}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="hotpink" roughness={0.4} />
        </mesh>
      </AbstractRigidBody>
    </group>
  );
}
