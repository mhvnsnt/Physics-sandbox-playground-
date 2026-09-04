import { useBVH } from '../physics/collision/bvh/useBVH';
import { MaterialRuntime } from '../materials/core/MaterialRuntime';
import { MaterialImpactEvent } from '../materials/core/MaterialImpactEvent';
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider, BallCollider, InstancedRigidBodies, RapierRigidBody } from '@react-three/rapier';
import { useSandboxStore } from '../store';
import * as THREE from 'three';

export function ObstacleCourse() {
  const groupRef = useRef<THREE.Group>(null);
  useBVH(groupRef);
  return (
    <group position={[5, 0, -5]} ref={groupRef}>
      {/* Incline */}
      <RigidBody type="fixed" position={[0, -0.5, 0]} rotation={[0.2, 0, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[4, 1, 4]} />
          <meshStandardMaterial color="#8b5cf6" />
        </mesh>
      </RigidBody>
      
      {/* Decline */}
      <RigidBody type="fixed" position={[0, -0.5, -4.5]} rotation={[-0.2, 0, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[4, 1, 4]} />
          <meshStandardMaterial color="#ec4899" />
        </mesh>
      </RigidBody>
      
      {/* Small obstacle */}
      <RigidBody type="fixed" position={[3, 0.25, -2]}>
        <mesh receiveShadow>
          <boxGeometry args={[1, 0.5, 1]} />
          <meshStandardMaterial color="#f59e0b" />
        </mesh>
      </RigidBody>
      
      {/* Raised platform */}
      <RigidBody type="fixed" position={[-3, 0.5, -2]}>
        <mesh receiveShadow>
          <boxGeometry args={[2, 1, 2]} />
          <meshStandardMaterial color="#10b981" />
        </mesh>
      </RigidBody>
    </group>
  );
}

export function Dummy() {
  const groupRef = useRef<THREE.Group>(null);
  useBVH(groupRef);
  const torsoRef = useRef<RapierRigidBody>(null);

  // A very simplified composed rigid body figure to act as "the dummy"
  // For robustness in React-Rapier, we'll build a simple stack of dynamic bodies that represent a figure
  return (
    <group position={[0, 4, 0]} ref={groupRef}>
      {/* Head */}
      <RigidBody position={[0, 1.5, 0]} colliders="ball" mass={1} restitution={0.2} friction={0.5}>
        <mesh castShadow>
          <sphereGeometry args={[0.4]} />
          <meshStandardMaterial color="#fca5a5" />
        </mesh>
      </RigidBody>

      {/* Torso */}
      <RigidBody ref={torsoRef} position={[0, 0, 0]} colliders="cuboid" mass={5} restitution={0.1} friction={0.5}>
        <mesh castShadow>
          <boxGeometry args={[1, 1.5, 0.5]} />
          <meshStandardMaterial color="#60a5fa" />
        </mesh>
      </RigidBody>

      {/* Base/Legs stand-in */}
      <RigidBody position={[0, -1.5, 0]} colliders="cuboid" mass={2} restitution={0.1} friction={0.8}>
        <mesh castShadow>
          <boxGeometry args={[1, 1, 0.5]} />
          <meshStandardMaterial color="#34d399" />
        </mesh>
      </RigidBody>
    </group>
  );
}

export function ParticleSystem() {
  const particles = useSandboxStore((state) => state.particles);

  return (
    <>
      {particles.map(p => {
         // Different visual treatments based on type
         if (p.type === 'snow_splash' || p.type === 'water_splash') {
            return (
              <group key={p.id} position={p.position}>
                {Array.from({length: Math.floor(Math.random() * 5) + 8}).map((_, i) => (
                  <mesh key={i} position={[(Math.random()-0.5)*1.5, (Math.random())*1.5, (Math.random()-0.5)*1.5]}>
                    <sphereGeometry args={[0.06]} />
                    <meshStandardMaterial color={p.color || (p.type === 'water_splash' ? '#3b82f6' : 'white')} transparent opacity={p.opacity ?? 0.7} />
                  </mesh>
                ))}
              </group>
            );
         } else if (p.type === 'slime_splat' || p.type === 'mud_splat') {
            return (
              <mesh key={p.id} position={[p.position[0], p.position[1]-0.15, p.position[2]]} rotation={[-Math.PI/2, 0, Math.random()]}>
                 <cylinderGeometry args={[0.6, 0.6, 0.05, 16]} />
                 <meshStandardMaterial color={p.color || (p.type === 'slime_splat' ? 'green' : '#713f12')} transparent opacity={p.opacity ?? 0.8} />
              </mesh>
            );
         }
         return null;
      })}
    </>
  );
}

export function Projectiles() {
  const projectiles = useSandboxStore((state) => state.projectiles);
  const removeProjectile = useSandboxStore((state) => state.removeProjectile);
  const addParticles = useSandboxStore((state) => state.addParticles);
  const viscosity = useSandboxStore((state) => state.projectileViscosity);
  const transparency = useSandboxStore((state) => state.projectileTransparency);

  return (
    <>
      {projectiles.map((p) => {
        let bounciness = 0.2;
        let mass = 1;
        let geometry = <sphereGeometry args={[0.3]} />;

        if (p.type === 'snow') {
          bounciness = 0.1;
          mass = 0.5;
        } else if (p.type === 'slime') {
          bounciness = 0.8; // Very bouncy jiggle physical feel
          mass = 1.5; // Heavy
        } else if (p.type === 'mud') {
          bounciness = 0.05; // Splats and stops
          mass = 2; // Heavy
        } else if (p.type === 'water') {
          bounciness = 0.1;
          mass = 0.8;
          geometry = <sphereGeometry args={[0.4, 16, 16]} />;
        } else if (p.type === 'lasso') {
          bounciness = 0.1;
          mass = 0.5;
          geometry = <torusGeometry args={[0.5, 0.05, 16, 32]} />;
        }
        
        // Fluid dynamics based on controls
        const damping = viscosity * 5; 

        return (
          <RigidBody
            key={p.id}
            position={p.position}
            linearVelocity={p.velocity}
            colliders={'ball'}
            restitution={bounciness}
            mass={mass}
            linearDamping={damping}
            angularDamping={damping}
            onCollisionEnter={(payload) => {
               if (payload.other.rigidBodyObject && !payload.target.rigidBodyObject?.name.includes('projectile')) {
                  // Forward to MaterialRuntime
                  const impactSpeed = payload.target.rigidBody?.linvel() ? new THREE.Vector3().copy(payload.target.rigidBody?.linvel() as any).length() : 5;
                  
                  // Need contact point/normal if available
                  const pos = payload.target.rigidBodyObject?.position || new THREE.Vector3();
                  const normal = new THREE.Vector3(0, 1, 0); // approximate if manifold not present
                  
                  const event: MaterialImpactEvent = {
                    materialId: p.id,
                    materialType: p.type === 'lasso' ? 'LASSO' : p.type.toUpperCase() as any,
                    position: new THREE.Vector3(pos.x, pos.y, pos.z),
                    normal,
                    incomingVelocity: new THREE.Vector3(p.velocity[0], p.velocity[1], p.velocity[2]),
                    impactSpeed: Math.max(impactSpeed, 1.0),
                    mass: mass,
                    contactArea: 0.5,
                  };
                  
                  MaterialRuntime.getInstance().handleImpact(event);
                  
                  // Still remove it immediately if not bouncy/lasso, for now we remove all handled fluids
                  if (p.type !== 'lasso') {
                     setTimeout(() => removeProjectile(p.id), 0);
                  } else {
                     setTimeout(() => removeProjectile(p.id), 3000);
                  }
               }
            }}
            name="projectile"
          >
            <mesh castShadow>
              {geometry}
              <meshStandardMaterial 
                color={p.color || (p.type === 'water' ? '#3b82f6' : p.type === 'lasso' ? '#d97706' : 'white')} 
                roughness={p.type === 'slime' || p.type === 'water' ? 0.1 : 0.9} 
                transparent={(p.opacity ?? transparency) < 1 || p.type === 'water'}
                opacity={p.type === 'water' ? ((p.opacity ?? transparency) < 1 ? (p.opacity ?? transparency) : 0.6) : (p.opacity ?? transparency)}
              />
            </mesh>
          </RigidBody>
        );
      })}
    </>
  );
}
