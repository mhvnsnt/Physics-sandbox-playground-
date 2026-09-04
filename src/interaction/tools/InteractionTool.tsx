import { useSandboxStore } from "../../store";
import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RigidBody, CapsuleCollider, useSphericalJoint, RapierRigidBody } from '@react-three/rapier';

export interface InteractionToolProps {
  id: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  length?: number;
  radius?: number;
  segments?: number;
  rigidity?: number;
  mass?: number;
  physicsMode?: 'dynamic' | 'kinematicPosition' | 'hybrid';
  contactEvents?: boolean;
}

// A single segment of the flexible tool
const ToolSegment = React.forwardRef<RapierRigidBody, {
  position: [number, number, number];
  length: number;
  radius: number;
  mass: number;
  physicsMode: 'dynamic' | 'kinematicPosition' | 'hybrid';
  onPointerDown?: (e: any) => void;
  onCollisionEnter?: (e: any) => void;
  showContactDebug?: boolean;
}>(({ position, length, radius, mass, physicsMode, onPointerDown, onCollisionEnter, showContactDebug }, ref) => {
  return (
    <RigidBody
      ref={ref}
      position={position}
      colliders={false}
      mass={mass}
      type={physicsMode === 'hybrid' ? 'dynamic' : physicsMode}
      linearDamping={2}
      angularDamping={5}
      onCollisionEnter={onCollisionEnter}
    >
      <CapsuleCollider args={[length / 2, radius]} />
      <mesh onPointerDown={onPointerDown}>
        <capsuleGeometry args={[radius, length, 16, 16]} />
        <meshStandardMaterial color={showContactDebug ? "#00ffcc" : "#ff5588"} roughness={0.4} />
      </mesh>
    </RigidBody>
  );
});

// Joint connecting two segments
function ToolJoint({
  parent,
  child,
  offset,
  rigidity
}: {
  parent: React.RefObject<RapierRigidBody>;
  child: React.RefObject<RapierRigidBody>;
  offset: number;
  rigidity: number;
}) {
  const anchor1 = useMemo(() => [0, -offset / 2, 0] as [number, number, number], [offset]);
  const anchor2 = useMemo(() => [0, offset / 2, 0] as [number, number, number], [offset]);
  
  useSphericalJoint(parent, child, [anchor1, anchor2]);

  // Apply restoring force to simulate rigidity/flexibility
  useFrame(() => {
    if (!parent.current || !child.current) return;
    // For a highly robust simulation, we'd apply angular springs to return to a 0-degree bend.
    // As a lightweight alternative, we can apply slight angular damping or direct torque.
    const q1 = parent.current.rotation();
    const q2 = child.current.rotation();
    
    // (Simplified) Restore alignment: 
    // This requires calculating the difference quaternion and applying a corrective torque.
  });

  return null;
}

import { TransformControls } from '@react-three/drei';

export function InteractionTool({
  id,
  position,
  rotation = [0, 0, 0],
  length = 1.0,
  radius = 0.1,
  segments = 4,
  rigidity = 100,
  mass = 1,
  physicsMode = 'dynamic',
  contactEvents = true
}: InteractionToolProps) {
  const segLength = length / segments;
  const segMass = mass / segments;

  const refs = useRef<React.RefObject<RapierRigidBody>[]>([]);
  if (refs.current.length !== segments) {
    refs.current = Array.from({ length: segments }, () => React.createRef<RapierRigidBody>());
  }

  const { selectedObjectId, setSelectedObjectId, transformMode, mode, showContactDebug } = useSandboxStore();
  const isSelected = selectedObjectId === id;

  const handlePointerDown = (e: any) => {
    e.stopPropagation();
    setSelectedObjectId(id);
  };

  const grabHandleRef = useRef<RapierRigidBody>(null);
  const [handleObj, setHandleObj] = React.useState<THREE.Object3D | null>(null);

  // Link the grab handle to the first segment
  const anchor1 = useMemo(() => [0, 0, 0] as [number, number, number], []);
  const anchor2 = useMemo(() => [0, segLength / 2, 0] as [number, number, number], [segLength]);
  
  useSphericalJoint(grabHandleRef, refs.current[0] || { current: null }, [anchor1, anchor2]);

  return (
    <group position={position} rotation={rotation}>
      <RigidBody ref={grabHandleRef} type="kinematicPosition" colliders={false}>
        <mesh ref={setHandleObj} visible={isSelected}>
           <sphereGeometry args={[radius * 1.5, 16, 16]} />
           <meshBasicMaterial color="yellow" wireframe />
        </mesh>
      </RigidBody>

      {isSelected && handleObj && mode === 'pose' && (
        <TransformControls object={handleObj} mode={transformMode} size={0.5} />
      )}

      {Array.from({ length: segments }).map((_, i) => (
        <ToolSegment
          key={`${id}-seg-${i}`}
          ref={refs.current[i]}
          position={[0, -i * segLength, 0]}
          length={segLength}
          radius={radius}
          mass={segMass}
          physicsMode={physicsMode}
          showContactDebug={showContactDebug}
          onPointerDown={handlePointerDown}
          onCollisionEnter={contactEvents ? (e) => {
            console.log(`[Interaction Contact] Tool ${id} collided with`, e.other.rigidBodyObject?.name || e.other.rigidBodyObject?.uuid);
            // In a real system, emit an event via InteractionRuntime
          } : undefined}
        />
      ))}

      {Array.from({ length: segments - 1 }).map((_, i) => (
        <ToolJoint
          key={`${id}-joint-${i}`}
          parent={refs.current[i]}
          child={refs.current[i + 1]}
          offset={segLength}
          rigidity={rigidity}
        />
      ))}
    </group>
  );
}
