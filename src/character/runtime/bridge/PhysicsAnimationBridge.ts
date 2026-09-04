import * as THREE from 'three';
import {
  ICharacterBody,
  IPoseBuffer,
  ICharacterMotion,
  TransformOwnershipMode
} from '../core/CharacterTypes';

export interface BoneOwnershipRule {
  boneIdentifier: string; // name or uuid
  mode: TransformOwnershipMode;
  blendWeight?: number;   // 0 = full animation, 1 = full physics
}

/**
 * PhysicsAnimationBridge: The authoritative transform ownership pipeline.
 *
 * Reconciles Animation (PoseBuffer), Physics (Ragdoll/Bodies), and Procedural Motion.
 * Enforces that NO external system directly mutates bones; all bone transforms
 * are evaluated and written ONCE per frame here.
 */
export class PhysicsAnimationBridge {
  public globalMode: TransformOwnershipMode = TransformOwnershipMode.ANIMATION_ONLY;
  public globalBlendWeight: number = 0.0; // 0.0 = animation, 1.0 = physics

  private boneOverrides: Map<string, { mode: TransformOwnershipMode; blendWeight: number }> = new Map();

  private tempVec = new THREE.Vector3();
  private tempQuat = new THREE.Quaternion();

  /**
   * Sets the global ownership mode for the entire character.
   */
  setGlobalMode(mode: TransformOwnershipMode, blendWeight: number = 0.0): void {
    this.globalMode = mode;
    this.globalBlendWeight = Math.max(0, Math.min(1, blendWeight));
  }

  /**
   * Sets per-bone ownership override (e.g. lower body physics ragdoll, upper body animated).
   */
  setBoneOverride(boneIdentifier: string, mode: TransformOwnershipMode, blendWeight: number = 1.0): void {
    this.boneOverrides.set(boneIdentifier, {
      mode,
      blendWeight: Math.max(0, Math.min(1, blendWeight))
    });
  }

  /**
   * Clears per-bone overrides.
   */
  clearBoneOverrides(): void {
    this.boneOverrides.clear();
  }

  /**
   * Evaluates the final authoritative transforms and writes to the character's skeleton.
   *
   * Single final transform pipeline:
   * Animation Pose + Physics Pose -> Ownership Weighting -> Procedural Offsets -> Write to Bone -> Skeleton Update.
   */
  evaluateAndApply(
    body: ICharacterBody,
    animPose: IPoseBuffer | null,
    physPose: IPoseBuffer | null,
    motion: ICharacterMotion | null | undefined,
    deltaTime: number
  ): void {
    const skeleton = body.getSkeleton();
    if (!skeleton) return;

    for (const bone of skeleton.bones) {
      // 1. Determine effective mode and blend weight for this bone
      const override = this.boneOverrides.get(bone.uuid) || (bone.name ? this.boneOverrides.get(bone.name) : undefined);
      const effectiveMode = override ? override.mode : this.globalMode;
      const effectiveWeight = override ? override.blendWeight : this.globalBlendWeight;

      const animSnap = animPose ? (animPose.getTransform(bone.uuid) || (bone.name ? animPose.getTransform(bone.name) : undefined)) : undefined;
      const physSnap = physPose ? (physPose.getTransform(bone.uuid) || (bone.name ? physPose.getTransform(bone.name) : undefined)) : undefined;

      // Base candidate position & rotation
      let finalPos = animSnap ? animSnap.position.clone() : bone.position.clone();
      let finalRot = animSnap ? animSnap.rotation.clone() : bone.quaternion.clone();
      let finalScale = animSnap ? animSnap.scale.clone() : bone.scale.clone();

      switch (effectiveMode) {
        case TransformOwnershipMode.ANIMATION_ONLY:
          if (animSnap) {
            finalPos.copy(animSnap.position);
            finalRot.copy(animSnap.rotation);
            finalScale.copy(animSnap.scale);
          }
          break;

        case TransformOwnershipMode.PHYSICS_ONLY:
          if (physSnap) {
            finalPos.copy(physSnap.position);
            finalRot.copy(physSnap.rotation);
            finalScale.copy(physSnap.scale);
          }
          break;

        case TransformOwnershipMode.ANIMATION_DRIVEN_PHYSICS:
          // Animation is primary; subtle compliance with physics if available
          if (animSnap && physSnap) {
            finalPos.copy(animSnap.position).lerp(physSnap.position, 0.1);
            finalRot.copy(animSnap.rotation).slerp(physSnap.rotation, 0.1);
          } else if (animSnap) {
            finalPos.copy(animSnap.position);
            finalRot.copy(animSnap.rotation);
          }
          break;

        case TransformOwnershipMode.PHYSICS_DRIVEN_ANIMATION:
          // Physics is primary; animation provides recovery or joint limits
          if (physSnap && animSnap) {
            finalPos.copy(physSnap.position).lerp(animSnap.position, 0.2);
            finalRot.copy(physSnap.rotation).slerp(animSnap.rotation, 0.2);
          } else if (physSnap) {
            finalPos.copy(physSnap.position);
            finalRot.copy(physSnap.rotation);
          }
          break;

        case TransformOwnershipMode.BLENDED:
          if (animSnap && physSnap) {
            finalPos.copy(animSnap.position).lerp(physSnap.position, effectiveWeight);
            finalRot.copy(animSnap.rotation).slerp(physSnap.rotation, effectiveWeight);
            finalScale.copy(animSnap.scale).lerp(physSnap.scale, effectiveWeight);
          } else if (physSnap && effectiveWeight > 0.5) {
            finalPos.copy(physSnap.position);
            finalRot.copy(physSnap.rotation);
          } else if (animSnap) {
            finalPos.copy(animSnap.position);
            finalRot.copy(animSnap.rotation);
          }
          break;
      }

      // 2. Apply Procedural Motion Offsets (e.g. breathing, look-at, spine sway)
      if (motion) {
        const procOffset = motion.getProceduralOffset(bone.uuid);
        if (procOffset) {
          finalPos.add(procOffset);
        }

        const procRot = motion.getProceduralRotation(bone.uuid);
        if (procRot) {
          finalRot.multiply(procRot);
        }
      }

      // 3. Write final authoritative transforms directly to Bone ONCE
      bone.position.copy(finalPos);
      bone.quaternion.copy(finalRot);
      bone.scale.copy(finalScale);
    }

    // 4. Update Skeleton and World Matrices
    skeleton.update();
  }
}
