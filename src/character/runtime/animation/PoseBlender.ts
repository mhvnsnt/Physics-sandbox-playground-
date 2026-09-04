import * as THREE from 'three';
import { IPoseBuffer } from '../core/CharacterTypes';
import { PoseBuffer } from './PoseBuffer';

export interface BoneMask {
  [boneIdentifier: string]: number; // weight between 0.0 and 1.0
}

/**
 * High-performance blender for skeletal poses.
 *
 * Supports global interpolation, per-bone masked layers, and additive blending.
 */
export class PoseBlender {
  private static tempQuat = new THREE.Quaternion();

  /**
   * Blends two poses together with a global weight (0 = base, 1 = target).
   */
  static blend(base: IPoseBuffer, target: IPoseBuffer, weight: number): PoseBuffer {
    return (base as PoseBuffer).lerp(target, weight);
  }

  /**
   * Blends target pose onto base pose using a per-bone weight mask.
   * Useful for layered animation (e.g., upper-body gesture while lower-body runs).
   */
  static blendMasked(
    base: IPoseBuffer,
    target: IPoseBuffer,
    mask: BoneMask,
    fallbackWeight: number = 0.0
  ): PoseBuffer {
    const result = new PoseBuffer();
    result.timestamp = performance.now();

    for (const [key, snapA] of base.bones.entries()) {
      const snapB = target.getTransform(key);
      if (!snapB) {
        result.setTransform(key, snapA);
        continue;
      }

      // Check mask for bone uuid or name
      const boneWeight = mask[snapA.boneUuid] !== undefined
        ? mask[snapA.boneUuid]
        : (snapA.boneName && mask[snapA.boneName] !== undefined ? mask[snapA.boneName] : fallbackWeight);

      const alpha = Math.max(0, Math.min(1, boneWeight));

      if (alpha <= 0.0) {
        result.setTransform(key, snapA);
      } else if (alpha >= 1.0) {
        result.setTransform(key, snapB);
      } else {
        const blendedPos = snapA.position.clone().lerp(snapB.position, alpha);
        const blendedRot = snapA.rotation.clone().slerp(snapB.rotation, alpha);
        const blendedScale = snapA.scale.clone().lerp(snapB.scale, alpha);

        result.bones.set(key, {
          boneName: snapA.boneName,
          boneUuid: snapA.boneUuid,
          position: blendedPos,
          rotation: blendedRot,
          scale: blendedScale
        });
      }
    }

    return result;
  }

  /**
   * Applies an additive pose delta onto a base pose.
   */
  static blendAdditive(
    base: IPoseBuffer,
    additiveDelta: IPoseBuffer,
    weight: number = 1.0
  ): PoseBuffer {
    const result = new PoseBuffer();
    result.timestamp = performance.now();
    const clampedWeight = Math.max(0, weight);

    for (const [key, baseSnap] of base.bones.entries()) {
      const deltaSnap = additiveDelta.getTransform(key);
      if (!deltaSnap) {
        result.setTransform(key, baseSnap);
        continue;
      }

      const newPos = baseSnap.position.clone().addScaledVector(deltaSnap.position, clampedWeight);
      const newScale = baseSnap.scale.clone().addScaledVector(
        new THREE.Vector3().subVectors(deltaSnap.scale, new THREE.Vector3(1, 1, 1)),
        clampedWeight
      );

      // Slerp from identity quaternion to delta rotation by weight
      this.tempQuat.identity().slerp(deltaSnap.rotation, clampedWeight);
      const newRot = baseSnap.rotation.clone().multiply(this.tempQuat);

      result.bones.set(key, {
        boneName: baseSnap.boneName,
        boneUuid: baseSnap.boneUuid,
        position: newPos,
        rotation: newRot,
        scale: newScale
      });
    }

    return result;
  }
}
