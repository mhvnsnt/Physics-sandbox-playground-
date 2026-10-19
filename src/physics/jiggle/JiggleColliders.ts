/**
 * JiggleColliders — collision volumes for jiggle-bone simulation.
 *
 * Technique ported from the open standards:
 * - VRM SpringBone (MIT, pixiv/three-vrm): sphere colliders with hitRadius;
 *   the simulated tail is pushed out of the collider so tissue never sinks
 *   into the body.
 * - KawaiiPhysics (MIT, pafuhana1213/KawaiiPhysics): sphere + capsule
 *   colliders evaluated per simulated bone; see third-party/kawaiiphysics/PORT-NOTES.md.
 *
 * Adult-3D usage: a sphere collider per breast (centered in the chest, NOT on
 * the surface) keeps breast tissue from clipping through the ribcage during
 * heavy bounce; a capsule along the thigh keeps thigh tissue off the opposite
 * leg. Colliders are authored in the PARENT bone's local space so they ride
 * the animation.
 */
import * as THREE from 'three';

export interface JiggleColliderBase {
  /** Radius of the collision volume (meters). */
  radius: number;
  /**
   * Push a simulated point out of the volume. `point` is modified in place.
   * `parentWorld` is the world matrix of the bone the collider is authored in.
   * Returns true if a pushout happened.
   */
  resolve(point: THREE.Vector3, parentWorld: THREE.Matrix4): boolean;
}

const _c = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _ap = new THREE.Vector3();

/** Sphere collider authored at `center` in the parent bone's local space. */
export class SphereCollider implements JiggleColliderBase {
  radius: number;
  center: THREE.Vector3;
  constructor(center: THREE.Vector3, radius: number) {
    this.center = center.clone();
    this.radius = radius;
  }
  resolve(point: THREE.Vector3, parentWorld: THREE.Matrix4): boolean {
    _c.copy(this.center).applyMatrix4(parentWorld);
    _a.subVectors(point, _c);
    const d = _a.length();
    const minDist = this.radius;
    if (d < minDist) {
      if (d > 1e-9) _a.multiplyScalar(1 / d);
      else _a.set(0, 0, 1);
      point.copy(_c).addScaledVector(_a, minDist);
      return true;
    }
    return false;
  }
}

/**
 * Capsule collider: a swept sphere between local points `a` and `b`.
 * Used for limbs (thigh capsule) and torso volumes.
 */
export class CapsuleCollider implements JiggleColliderBase {
  radius: number;
  a: THREE.Vector3;
  b: THREE.Vector3;
  constructor(a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    this.a = a.clone();
    this.b = b.clone();
    this.radius = radius;
  }
  resolve(point: THREE.Vector3, parentWorld: THREE.Matrix4): boolean {
    _a.copy(this.a).applyMatrix4(parentWorld);
    _b.copy(this.b).applyMatrix4(parentWorld);
    _ab.subVectors(_b, _a);
    _ap.subVectors(point, _a);
    const lenSq = _ab.lengthSq();
    let t = lenSq > 1e-12 ? _ap.dot(_ab) / lenSq : 0;
    t = Math.min(1, Math.max(0, t));
    _c.copy(_a).addScaledVector(_ab, t); // closest point on segment
    _ap.subVectors(point, _c);
    const d = _ap.length();
    if (d < this.radius) {
      if (d > 1e-9) _ap.multiplyScalar(1 / d);
      else _ap.set(0, 0, 1);
      point.copy(_c).addScaledVector(_ap, this.radius);
      return true;
    }
    return false;
  }
}
