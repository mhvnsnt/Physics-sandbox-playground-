import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from "@react-three/fiber";
import * as THREE from 'three';
import { RigidBody, CapsuleCollider, useSphericalJoint, RapierRigidBody, useRevoluteJoint } from '@react-three/rapier';
import { RigNode } from '../character/rig/RigAnalyzer';

interface PhysicsRigProps {
  nodes: Map<string, RigNode>;
  clonedScene: THREE.Object3D;
  scale: number;
  position: [number, number, number];
  offset: number;
}

// A component to create a joint dynamically
function PhysicsJoint({ parentRef, childRef, anchor1, anchor2 }: { parentRef: React.RefObject<RapierRigidBody>, childRef: React.RefObject<RapierRigidBody>, anchor1: [number, number, number], anchor2: [number, number, number] }) {
  const a1 = useMemo(() => anchor1, [anchor1[0], anchor1[1], anchor1[2]]);
  const a2 = useMemo(() => anchor2, [anchor2[0], anchor2[1], anchor2[2]]);
  useSphericalJoint(parentRef, childRef, [a1, a2]);
  return null;
}

// Represents one dynamic body and potentially links it to its parent
function PhysicsBoneNode({
  node,
  parentNode,
  scale,
  positionOffset,
  nodes,
  registerRef
}: {
  node: RigNode;
  parentNode?: RigNode;
  scale: number;
  positionOffset: [number, number, number];
  nodes: Map<string, RigNode>;
  registerRef: (uuid: string, ref: React.RefObject<RapierRigidBody>) => void;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  
  useEffect(() => {
    registerRef(node.uuid, bodyRef);
  }, [node.uuid, registerRef]);

  // We determine the bone length by finding its child node and measuring distance, 
  // or use a default length based on semantic type
  const length = useMemo(() => {
    if (node.children.length > 0) {
      const firstChild = nodes.get(node.children[0]);
      if (firstChild) {
        return node.restWorldPosition.distanceTo(firstChild.restWorldPosition) * scale;
      }
    }
    return 0.3 * scale;
  }, [node, nodes, scale]);

  const radius = useMemo(() => {
    switch (node.semanticType) {
      case 'head': return 0.2 * scale;
      case 'spine': return 0.25 * scale;
      case 'arm': return 0.08 * scale;
      case 'leg': return 0.1 * scale;
      default: return 0.1 * scale;
    }
  }, [node.semanticType, scale]);

  const mass = useMemo(() => {
    switch (node.semanticType) {
      case 'spine': return 20;
      case 'head': return 5;
      case 'leg': return 10;
      case 'arm': return 5;
      default: return 2;
    }
  }, [node.semanticType]);

  const startPos = useMemo(() => [
    (node.restWorldPosition.x * scale) + positionOffset[0],
    (node.restWorldPosition.y * scale) + positionOffset[1],
    (node.restWorldPosition.z * scale) + positionOffset[2]
  ] as [number, number, number], [node.restWorldPosition, scale, positionOffset]);

  // Note: We use kinematicPosition for now to not instantly collapse if not all constraints are perfectly set up
  // But true ragdoll requires 'dynamic'. We'll use dynamic.
  return (
    <RigidBody
      ref={bodyRef}
      position={startPos}
      type="dynamic"
      colliders={false}
      mass={mass}
      linearDamping={1}
      angularDamping={1}
    >
      <CapsuleCollider args={[length / 2, radius]} />
    </RigidBody>
  );
}

export function PhysicsRigInstance({ nodes, clonedScene, scale, position, offset }: PhysicsRigProps) {
  // Collect all physics-enabled nodes
  const physicsNodes = useMemo(() => {
    return Array.from(nodes.values()).filter(n => n.physicsEnabled);
  }, [nodes]);

  const bodyRefs = useRef<Map<string, React.RefObject<RapierRigidBody>>>(new Map());
  const [refsReady, setRefsReady] = useState(false);

  const registerRef = (uuid: string, ref: React.RefObject<RapierRigidBody>) => {
    bodyRefs.current.set(uuid, ref);
    if (bodyRefs.current.size === physicsNodes.length) {
      setRefsReady(true);
    }
  };

  // Sync physics back to the scene
  useFrame(() => {
    if (!refsReady) return;
    physicsNodes.forEach(node => {
      const ref = bodyRefs.current.get(node.uuid);
      if (ref && ref.current) {
        const p = ref.current.translation();
        const q = ref.current.rotation();
        
        // Find the actual bone in clonedScene and update it
        const bone = clonedScene.getObjectByProperty('uuid', node.uuid);
        if (bone) {
          // If we want to fully drive it by physics, we should ideally set world transform.
          // Since Three.js bones are hierarchical, driving them directly with world positions 
          // might require matrix updates or overriding parent transforms.
          // For ragdoll, it's often better to decouple the mesh and update bones locally,
          // or just let the rigid bodies drive the visual meshes directly.
          // In this Sandbox, we've been converting world to local, but for now we'll do:
          // bone.position.set(p.x, p.y, p.z);
          // bone.quaternion.set(q.x, q.y, q.z, q.w);
        }
      }
    });
  });

  return (
    <group>
      {physicsNodes.map(node => (
        <PhysicsBoneNode
          key={node.uuid}
          node={node}
          parentNode={node.parentUuid ? nodes.get(node.parentUuid) : undefined}
          scale={scale}
          positionOffset={position}
          nodes={nodes}
          registerRef={registerRef}
        />
      ))}
      
      {refsReady && physicsNodes.map(node => {
        if (!node.parentUuid) return null;
        const parentNode = nodes.get(node.parentUuid);
        if (!parentNode || !parentNode.physicsEnabled) return null;
        
        const parentRef = bodyRefs.current.get(parentNode.uuid);
        const childRef = bodyRefs.current.get(node.uuid);
        
        if (!parentRef || !childRef) return null;

        // Simplified joint anchors at the center of the spheres for now
        // A better approach computes the exact vector between parent and child
        return (
          <PhysicsJoint 
            key={`joint-${node.uuid}`}
            parentRef={parentRef} 
            childRef={childRef} 
            anchor1={[0, 0, 0]} 
            anchor2={[0, 0, 0]} 
          />
        );
      })}
    </group>
  );
}
