import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  Vehicle,
  EntityManager,
  SeekBehavior,
  WanderBehavior,
  FleeBehavior,
  Vector3,
} from 'yuka';
import { useLabStore } from './labStore';

/**
 * AI movement test dummy (yuka) — a Vehicle with steering behaviors
 * driving a simple capsule rig. Yuka owns the AI state; three.js is
 * presentation only. Seek chases the green target marker, Flee runs
 * from the red threat marker, Wander roams freely.
 */
export default function YukaDummyRig() {
  const enabled = useLabStore((s) => s.yukaEnabled);
  const behavior = useLabStore((s) => s.yukaBehavior);
  const yukaTarget = useLabStore((s) => s.yukaTarget);
  const yukaSpeed = useLabStore((s) => s.yukaSpeed);

  const group = useRef<THREE.Group>(null);
  const targetMarker = useRef<THREE.Mesh>(null);

  const sim = useMemo(() => {
    const manager = new EntityManager();
    const vehicle = new Vehicle();
    vehicle.position.set(-5, 0.9, -2);
    vehicle.maxSpeed = 3;
    vehicle.updateOrientation = false; // we face it manually (yaw only)
    const seek = new SeekBehavior();
    const wander = new WanderBehavior();
    const flee = new FleeBehavior();
    const threat = new Vector3(5, 0.9, 5);
    manager.add(vehicle);
    return { manager, vehicle, seek, wander, flee, threat };
  }, []);

  // Swap steering behaviors when the panel selection changes
  useEffect(() => {
    const { vehicle, seek, wander, flee } = sim;
    vehicle.steering.clear();
    if (behavior === 'seek') {
      seek.target.set(yukaTarget[0], 0.9, yukaTarget[2]);
      vehicle.steering.add(seek);
    } else if (behavior === 'flee') {
      flee.target.copy(sim.threat);
      vehicle.steering.add(flee);
    } else {
      vehicle.steering.add(wander);
    }
    vehicle.maxSpeed = yukaSpeed;
  }, [sim, behavior, yukaTarget, yukaSpeed]);

  useFrame((_, delta) => {
    if (!enabled) return;
    sim.manager.update(Math.min(delta, 0.05));
    const v = sim.vehicle;
    // Keep the dummy on the ground plane
    v.position.y = 0.9;
    group.current?.position.set(v.position.x, v.position.y, v.position.z);
    if (v.velocity.lengthSq() > 0.05 && group.current) {
      const look = new THREE.Vector3(
        group.current.position.x + v.velocity.x,
        group.current.position.y,
        group.current.position.z + v.velocity.z
      );
      group.current.lookAt(look);
    }
    targetMarker.current?.position.set(yukaTarget[0], 0.15, yukaTarget[2]);
  });

  if (!enabled) return null;
  return (
    <group>
      <group ref={group}>
        <mesh castShadow position={[0, 0, 0]}>
          <capsuleGeometry args={[0.35, 0.9, 8, 16]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.5} />
        </mesh>
        <mesh castShadow position={[0, 0.85, 0]}>
          <sphereGeometry args={[0.28, 24, 18]} />
          <meshStandardMaterial color="#bae6fd" roughness={0.5} />
        </mesh>
      </group>
      {/* Seek target marker */}
      {behavior === 'seek' && (
        <mesh ref={targetMarker} position={[yukaTarget[0], 0.15, yukaTarget[2]]}>
          <sphereGeometry args={[0.18, 16, 12]} />
          <meshStandardMaterial color="#4ade80" emissive="#166534" />
        </mesh>
      )}
      {/* Flee threat marker */}
      {behavior === 'flee' && (
        <mesh position={[sim.threat.x, 0.15, sim.threat.z]}>
          <sphereGeometry args={[0.18, 16, 12]} />
          <meshStandardMaterial color="#f87171" emissive="#7f1d1d" />
        </mesh>
      )}
    </group>
  );
}
