import * as THREE from 'three';
import { ICharacterPhysics, IPoseBuffer } from '../core/CharacterTypes';
import { PoseBuffer } from '../animation/PoseBuffer';
import { CharacterBody } from '../body/CharacterBody';

/**
 * CharacterPhysicsLayer: Manages character dynamic/ragdoll bone physics.
 * Exposes the physics state as an engine-neutral PoseBuffer.
 */
export class CharacterPhysicsLayer implements ICharacterPhysics {
  private body: CharacterBody;
  private physicsPose: PoseBuffer = new PoseBuffer();
  private gravity: THREE.Vector3 = new THREE.Vector3(0, -9.81, 0);
  private boneVelocities: Map<string, THREE.Vector3> = new Map();

  constructor(body: CharacterBody) {
    this.body = body;
    const skeleton = body.getSkeleton();
    if (skeleton) {
      this.physicsPose.fromSkeleton(skeleton);
    }
  }

  getPhysicsPose(): IPoseBuffer | null {
    return this.physicsPose;
  }

  setGravity(gravity: THREE.Vector3): void {
    this.gravity.copy(gravity);
  }

  applyImpulse(boneUuid: string, impulse: THREE.Vector3): void {
    let vel = this.boneVelocities.get(boneUuid);
    if (!vel) {
      vel = new THREE.Vector3();
      this.boneVelocities.set(boneUuid, vel);
    }
    vel.add(impulse);
  }

  update(deltaTime: number): void {
    if (deltaTime <= 0) return;

    // If body is in ragdoll mode, simulate spring/damping or inertia towards resting limit
    if (this.body.physics.isRagdoll) {
      for (const [key, snap] of this.physicsPose.bones.entries()) {
        const vel = this.boneVelocities.get(key) || new THREE.Vector3();
        vel.addScaledVector(this.gravity, deltaTime * 0.1);
        vel.multiplyScalar(0.92); // damping

        snap.position.addScaledVector(vel, deltaTime);
      }
    }
  }
}
