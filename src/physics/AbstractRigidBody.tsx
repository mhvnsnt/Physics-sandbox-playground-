import React, { useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody } from '@react-three/rapier';
import { useSandboxStore } from '../store';
import { PhysicsBackendManager } from './backend/PhysicsBackendManager';
import * as THREE from 'three';

interface AbstractRigidBodyProps {
  id?: string;
  shape?: 'box' | 'sphere' | 'capsule';
  args?: number[];
  type?: 'fixed' | 'dynamic' | 'kinematicPosition';
  position?: [number, number, number];
  rotation?: [number, number, number];
  mass?: number;
  restitution?: number;
  friction?: number;
  children?: React.ReactNode;
}

export const AbstractRigidBody = React.forwardRef<any, AbstractRigidBodyProps>(({ id, shape, args, children, type = 'dynamic', position, rotation, mass, restitution, friction }, ref) => {
  const backend = useSandboxStore((state) => state.physicsBackend);
  const internalId = useRef(id || 'body_' + Math.random().toString(36).substring(7)).current;
  const meshRef = useRef<THREE.Group>(null);
  
  useEffect(() => {
    if (backend === 'jolt') {
      const pos = new THREE.Vector3();
      const rot = new THREE.Quaternion();
      
      if (position) pos.set(position[0], position[1], position[2]);
      if (rotation) {
        if (Array.isArray(rotation)) {
           new THREE.Euler(rotation[0], rotation[1], rotation[2]);
           rot.setFromEuler(new THREE.Euler(rotation[0], rotation[1], rotation[2]));
        }
      }

      PhysicsBackendManager.getInstance().createBody(internalId, {
        type: type as any,
        shape: shape || 'box',
        args: args || [1, 1, 1],
        position: pos,
        rotation: rot,
        mass: mass as number
      });
      
      return () => {
        PhysicsBackendManager.getInstance().removeBody(internalId);
      };
    }
  }, [backend, internalId, type, shape, args, position, rotation, mass]);
  
  useFrame(() => {
    if (backend === 'jolt' && meshRef.current) {
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      PhysicsBackendManager.getInstance().getBodyPosition(internalId, p);
      PhysicsBackendManager.getInstance().getBodyRotation(internalId, q);
      meshRef.current.position.copy(p);
      meshRef.current.quaternion.copy(q);
    }
  });
  
  if (backend === 'rapier') {
    return (
      <RigidBody 
        ref={ref as any} 
        type={type as any} 
        position={position as any} 
        rotation={rotation as any}
        mass={mass}
        restitution={restitution}
        friction={friction}
      >
        {children}
      </RigidBody>
    );
  }
  
  return (
    <group ref={meshRef as any} position={position as any} rotation={rotation as any}>
      {children}
    </group>
  );
});
