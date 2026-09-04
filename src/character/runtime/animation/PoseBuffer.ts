import * as THREE from 'three';
import { BoneTransformSnapshot, IPoseBuffer } from '../core/CharacterTypes';

/**
 * High-performance, engine-neutral representation of a skeletal pose.
 *
 * Stores local bone transforms and supports cloning, slerp blending,
 * snapshotting from skeletons, and applying to skeletons.
 */
export class PoseBuffer implements IPoseBuffer {
  public bones: Map<string, BoneTransformSnapshot> = new Map();
  public timestamp: number = 0;

  constructor() {
    this.timestamp = performance.now();
  }

  getTransform(nameOrUuid: string): BoneTransformSnapshot | undefined {
    return this.bones.get(nameOrUuid);
  }

  setTransform(nameOrUuid: string, snapshot: BoneTransformSnapshot): void {
    this.bones.set(nameOrUuid, {
      boneName: snapshot.boneName,
      boneUuid: snapshot.boneUuid,
      position: snapshot.position.clone(),
      rotation: snapshot.rotation.clone(),
      scale: snapshot.scale.clone()
    });
  }

  /**
   * Captures the current local transforms of all bones in the given skeleton.
   */
  fromSkeleton(skeleton: THREE.Skeleton): void {
    this.bones.clear();
    for (const bone of skeleton.bones) {
      this.bones.set(bone.uuid, {
        boneName: bone.name || '',
        boneUuid: bone.uuid,
        position: bone.position.clone(),
        rotation: bone.quaternion.clone(),
        scale: bone.scale.clone()
      });
      if (bone.name) {
        this.bones.set(bone.name, {
          boneName: bone.name,
          boneUuid: bone.uuid,
          position: bone.position.clone(),
          rotation: bone.quaternion.clone(),
          scale: bone.scale.clone()
        });
      }
    }
    this.timestamp = performance.now();
  }

  /**
   * Applies this pose directly onto the given skeleton's bones.
   */
  applyToSkeleton(skeleton: THREE.Skeleton): void {
    for (const bone of skeleton.bones) {
      const snap = this.bones.get(bone.uuid) || (bone.name ? this.bones.get(bone.name) : undefined);
      if (snap) {
        bone.position.copy(snap.position);
        bone.quaternion.copy(snap.rotation);
        bone.scale.copy(snap.scale);
      }
    }
  }

  clone(): PoseBuffer {
    const copy = new PoseBuffer();
    copy.timestamp = this.timestamp;
    for (const [key, snap] of this.bones.entries()) {
      copy.bones.set(key, {
        boneName: snap.boneName,
        boneUuid: snap.boneUuid,
        position: snap.position.clone(),
        rotation: snap.rotation.clone(),
        scale: snap.scale.clone()
      });
    }
    return copy;
  }

  copy(other: IPoseBuffer): void {
    this.bones.clear();
    this.timestamp = other.timestamp;
    for (const [key, snap] of other.bones.entries()) {
      this.bones.set(key, {
        boneName: snap.boneName,
        boneUuid: snap.boneUuid,
        position: snap.position.clone(),
        rotation: snap.rotation.clone(),
        scale: snap.scale.clone()
      });
    }
  }

  /**
   * Linearly interpolates positions/scales and spherically interpolates rotations toward target pose.
   */
  lerp(target: IPoseBuffer, alpha: number): PoseBuffer {
    const clampedAlpha = Math.max(0, Math.min(1, alpha));
    const result = new PoseBuffer();
    result.timestamp = performance.now();

    for (const [key, snapA] of this.bones.entries()) {
      const snapB = target.getTransform(key);
      if (!snapB) {
        result.setTransform(key, snapA);
        continue;
      }

      const blendedPos = snapA.position.clone().lerp(snapB.position, clampedAlpha);
      const blendedRot = snapA.rotation.clone().slerp(snapB.rotation, clampedAlpha);
      const blendedScale = snapA.scale.clone().lerp(snapB.scale, clampedAlpha);

      result.bones.set(key, {
        boneName: snapA.boneName,
        boneUuid: snapA.boneUuid,
        position: blendedPos,
        rotation: blendedRot,
        scale: blendedScale
      });
    }

    return result;
  }

  reset(): void {
    this.bones.clear();
  }
}
