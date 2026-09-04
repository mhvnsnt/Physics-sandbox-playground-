import React, { useRef, useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSandboxStore } from '../store';
import { globalDeformableSolver } from '../physics/deformable/DeformableSolver';
import { DeformableBody } from '../physics/deformable/DeformableBody';
import { DistanceConstraint } from '../physics/deformable/constraints/DistanceConstraint';
import { ShapeMatchingConstraint } from '../physics/deformable/constraints/ShapeMatchingConstraint';

interface DeformableRegionProps {
  id?: string;
  bones: THREE.Bone[];
  stiffness?: number;
  damping?: number;
  mass?: number;
  gravity?: THREE.Vector3;
}

export function DeformableRegion({ 
  id = 'region_' + Math.random().toString(36).substring(7),
  bones, 
  stiffness = 150, 
  damping = 10, 
  mass = 1,
  gravity = new THREE.Vector3(0, -9.8, 0)
}: DeformableRegionProps) {
  
  const { deformationMode } = useSandboxStore();
  
  // Store original positions and rotations
  const initialStates = useMemo(() => {
    return bones.map(b => ({
      position: b.position.clone(),
      quaternion: b.quaternion.clone(),
      worldPosition: new THREE.Vector3(),
      velocity: new THREE.Vector3()
    }));
  }, [bones]);

  // Setup XPBD Body
  useEffect(() => {
    if (bones.length === 0) return;

    // Create a DeformableBody out of the bones
    const points = bones.map(b => b.position.clone());
    const masses = bones.map(() => mass);
    const body = new DeformableBody(id, points, masses);
    
    // Bind particles to bones
    body.mesh.particles.forEach((p, i) => {
      p.bindId = bones[i].uuid;
    });

    // Add Distance constraints between consecutive bones
    for (let i = 0; i < body.mesh.particles.length - 1; i++) {
      body.constraints.addConstraint(new DistanceConstraint(
        body.mesh.particles[i],
        body.mesh.particles[i+1],
        0.001 // compliance
      ));
    }

    // Add ShapeMatching constraints to pull them back to rest pose
    for (let i = 0; i < body.mesh.particles.length; i++) {
      body.constraints.addConstraint(new ShapeMatchingConstraint(
        body.mesh.particles[i],
        0.01 // compliance (inverse stiffness)
      ));
    }

    globalDeformableSolver.addBody(body);

    return () => {
      globalDeformableSolver.removeBody(id);
    };
  }, [bones, id, mass]);

  // Sync mode
  useEffect(() => {
    globalDeformableSolver.mode = deformationMode;
  }, [deformationMode]);

  useFrame((state, delta) => {
    if (!bones || bones.length === 0) return;
    
    // XPBD update (runs the global solver and gets outputs)
    if (deformationMode === 'xpbd') {
      const output = globalDeformableSolver.step(delta);
      
      // Apply deformation signals
      for (const signal of output.signals) {
        if (signal.type === 'bone') {
          const targetBone = bones.find(b => b.uuid === signal.id);
          if (targetBone && signal.positionOffset) {
             const idx = bones.indexOf(targetBone);
             const restPos = initialStates[idx].position;
             targetBone.position.copy(restPos).add(signal.positionOffset);
          }
        }
      }
      return;
    }

    // Simple spring/damper soft-body secondary motion simulation (Legacy Procedural)
    // This applies spring forces towards the bone's rest position
    
    bones.forEach((bone, i) => {
      const initialState = initialStates[i];
      
      // Calculate current world position
      const currentWorldPos = new THREE.Vector3();
      bone.getWorldPosition(currentWorldPos);

      // Target position based on parent
      const targetLocalPos = initialState.position;
      
      // Force calculation
      const force = new THREE.Vector3();
      
      // Gravity
      force.add(gravity.clone().multiplyScalar(mass));

      // Spring (F = -k * x)
      const displacement = new THREE.Vector3().subVectors(bone.position, targetLocalPos);
      force.sub(displacement.multiplyScalar(stiffness));

      // Damping (F = -c * v)
      force.sub(initialState.velocity.clone().multiplyScalar(damping));

      // Integrate
      const acceleration = force.divideScalar(mass);
      initialState.velocity.add(acceleration.multiplyScalar(delta));
      bone.position.add(initialState.velocity.clone().multiplyScalar(delta));
    });
  });

  return null;
}
