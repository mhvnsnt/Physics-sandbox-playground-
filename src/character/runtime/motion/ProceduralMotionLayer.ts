import * as THREE from 'three';
import { ICharacterMotion } from '../core/CharacterTypes';

/**
 * Procedural motion layer handling breathing cycles, spine sway, and head look-at.
 */
export class ProceduralMotionLayer implements ICharacterMotion {
  private breathingEnabled: boolean = true;
  private breathingSpeed: number = 1.5;
  private breathingIntensity: number = 0.03;
  private breathingPhase: number = 0;

  private lookAtTarget: THREE.Vector3 | null = null;
  private spineBoneUuids: Set<string> = new Set();
  private headBoneUuid: string | null = null;

  private offsets: Map<string, THREE.Vector3> = new Map();
  private rotations: Map<string, THREE.Quaternion> = new Map();

  setBreathingEnabled(enabled: boolean): void {
    this.breathingEnabled = enabled;
  }

  setLookAtTarget(target: THREE.Vector3 | null): void {
    this.lookAtTarget = target ? target.clone() : null;
  }

  registerSpineBone(uuid: string): void {
    this.spineBoneUuids.add(uuid);
  }

  setHeadBone(uuid: string): void {
    this.headBoneUuid = uuid;
  }

  getProceduralOffset(boneUuid: string): THREE.Vector3 | null {
    return this.offsets.get(boneUuid) || null;
  }

  getProceduralRotation(boneUuid: string): THREE.Quaternion | null {
    return this.rotations.get(boneUuid) || null;
  }

  update(deltaTime: number): void {
    this.offsets.clear();
    this.rotations.clear();

    // 1. Procedural breathing
    if (this.breathingEnabled) {
      this.breathingPhase += deltaTime * this.breathingSpeed;
      const breathVal = Math.sin(this.breathingPhase);
      const breathOffset = new THREE.Vector3(0, breathVal * this.breathingIntensity * 0.5, breathVal * this.breathingIntensity);

      for (const spineUuid of this.spineBoneUuids) {
        this.offsets.set(spineUuid, breathOffset.clone());
        const breathRot = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0, 0),
          breathVal * 0.015
        );
        this.rotations.set(spineUuid, breathRot);
      }
    }

    // 2. Procedural look-at
    if (this.lookAtTarget && this.headBoneUuid) {
      // Small directional tilt towards target
      const lookRot = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        Math.atan2(this.lookAtTarget.x, this.lookAtTarget.z) * 0.25
      );
      this.rotations.set(this.headBoneUuid, lookRot);
    }
  }
}
