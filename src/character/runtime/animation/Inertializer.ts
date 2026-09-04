import * as THREE from 'three';
import { IPoseBuffer, BoneTransformSnapshot } from '../core/CharacterTypes';
import { PoseBuffer } from './PoseBuffer';

interface BoneInertialState {
  posOffset: THREE.Vector3;
  posVelocity: THREE.Vector3;
  rotOffset: THREE.Vector3; // rotation vector (axis * angle)
  rotVelocity: THREE.Vector3;
}

/**
 * Inertializer transition smoother based on critically damped spring decay.
 *
 * Eliminates visual popping when transitioning between disparate animation clips
 * without requiring multiple active overlapping tracks.
 */
export class Inertializer {
  private active: boolean = false;
  private transitionTime: number = 0;
  private duration: number = 0.25; // seconds
  private omega: number = 14.0;    // natural angular frequency for critical damping

  private boneStates: Map<string, BoneInertialState> = new Map();
  private prevPose: PoseBuffer | null = null;
  private prevTimestamp: number = 0;

  /**
   * Triggers an inertialized transition from the current pose to the incoming new animation pose.
   */
  transition(fromPose: IPoseBuffer, toPose: IPoseBuffer, durationSeconds: number = 0.25): void {
    this.duration = Math.max(0.01, durationSeconds);
    this.omega = 4.0 / this.duration; // Reaches ~98% decay at t = duration
    this.transitionTime = 0;
    this.active = true;
    this.boneStates.clear();

    for (const [key, snapFrom] of fromPose.bones.entries()) {
      const snapTo = toPose.getTransform(key);
      if (!snapTo) continue;

      // Positional offset: x0 = from - to
      const posOffset = new THREE.Vector3().subVectors(snapFrom.position, snapTo.position);
      const posVelocity = new THREE.Vector3(); // default rest velocity

      // Rotational offset: q_rel = q_to^(-1) * q_from
      const qInvTo = snapTo.rotation.clone().invert();
      const qRel = qInvTo.multiply(snapFrom.rotation);

      // Convert relative quaternion to rotation vector
      const rotOffset = this.quaternionToRotationVector(qRel);
      const rotVelocity = new THREE.Vector3();

      this.boneStates.set(key, {
        posOffset,
        posVelocity,
        rotOffset,
        rotVelocity
      });
    }
  }

  /**
   * Applies the decaying inertialization offsets to the active pose.
   */
  apply(activePose: IPoseBuffer, deltaTime: number): PoseBuffer {
    if (!this.active || this.transitionTime >= this.duration) {
      this.active = false;
      return activePose as PoseBuffer;
    }

    this.transitionTime += deltaTime;
    const t = this.transitionTime;

    if (t >= this.duration) {
      this.active = false;
      return activePose as PoseBuffer;
    }

    // Critically damped spring decay:
    // f(t) = (x0 + (v0 + omega * x0) * t) * exp(-omega * t)
    const decay = Math.exp(-this.omega * t);

    const result = new PoseBuffer();
    result.timestamp = performance.now();

    for (const [key, snap] of activePose.bones.entries()) {
      const state = this.boneStates.get(key);
      if (!state) {
        result.setTransform(key, snap);
        continue;
      }

      // Compute decaying position offset
      const cPos = state.posOffset.clone().multiplyScalar(1 + this.omega * t);
      cPos.addScaledVector(state.posVelocity, t);
      cPos.multiplyScalar(decay);

      const smoothedPos = snap.position.clone().add(cPos);

      // Compute decaying rotation vector
      const cRot = state.rotOffset.clone().multiplyScalar(1 + this.omega * t);
      cRot.addScaledVector(state.rotVelocity, t);
      cRot.multiplyScalar(decay);

      const qOffset = this.rotationVectorToQuaternion(cRot);
      const smoothedRot = snap.rotation.clone().multiply(qOffset);

      result.bones.set(key, {
        boneName: snap.boneName,
        boneUuid: snap.boneUuid,
        position: smoothedPos,
        rotation: smoothedRot,
        scale: snap.scale.clone()
      });
    }

    return result;
  }

  isActive(): boolean {
    return this.active;
  }

  private quaternionToRotationVector(q: THREE.Quaternion): THREE.Vector3 {
    // Ensure shortest path
    let w = q.w;
    let x = q.x;
    let y = q.y;
    let z = q.z;
    if (w < 0) {
      w = -w; x = -x; y = -y; z = -z;
    }

    const angle = 2 * Math.acos(Math.min(1, Math.max(-1, w)));
    const sinHalfAngle = Math.sqrt(Math.max(0, 1 - w * w));
    if (sinHalfAngle < 0.0001) {
      return new THREE.Vector3(0, 0, 0);
    }

    return new THREE.Vector3(
      (x / sinHalfAngle) * angle,
      (y / sinHalfAngle) * angle,
      (z / sinHalfAngle) * angle
    );
  }

  private rotationVectorToQuaternion(v: THREE.Vector3): THREE.Quaternion {
    const angle = v.length();
    if (angle < 0.0001) {
      return new THREE.Quaternion(0, 0, 0, 1);
    }
    const axis = v.clone().divideScalar(angle);
    return new THREE.Quaternion().setFromAxisAngle(axis, angle);
  }
}
