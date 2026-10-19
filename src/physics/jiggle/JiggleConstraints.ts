/**
 * JiggleConstraints — cohesion constraints between jiggle bones.
 *
 * Technique: KawaiiPhysics "Bone Constraint" (MIT, pafuhana1213/KawaiiPhysics,
 * stabilized v1.19) — an XPBD-style distance constraint that keeps the
 * distance between two simulated bones constant. Where KawaiiPhysics uses it
 * to keep skirt chains from spreading/crossing, we use it to keep paired
 * soft-tissue bones (breast L/R, glute L/R) cohesive: they can still lag and
 * overshoot independently, but they can't separate or interpenetrate
 * unnaturally.
 *
 * Also provides per-bone angular limits (KawaiiPhysics "Limits"): a hard cap
 * on how far a jiggle bone may rotate away from its rest direction, which
 * stops the "rubber hose" stretching the owner flagged.
 *
 * See third-party/kawaiiphysics/PORT-NOTES.md for the mapping.
 */
import * as THREE from 'three';

const _d = new THREE.Vector3();

/**
 * XPBD distance constraint between two simulated tip positions.
 * Call after the per-bone verlet step, before writing bones.
 */
export class DistanceConstraint {
  /** Indices into the system's state array. */
  ia: number;
  ib: number;
  /** Rest distance to preserve (meters). */
  restDistance: number;
  /** 0..1 — how strongly to enforce (1 = rigid). */
  stiffness: number;

  constructor(ia: number, ib: number, restDistance: number, stiffness = 0.5) {
    this.ia = ia;
    this.ib = ib;
    this.restDistance = restDistance;
    this.stiffness = Math.min(1, Math.max(0, stiffness));
  }

  /** `positions` are the mutable simulated tip positions (world space). */
  solve(positions: THREE.Vector3[]): void {
    const pa = positions[this.ia];
    const pb = positions[this.ib];
    if (!pa || !pb) return;
    _d.subVectors(pb, pa);
    const dist = _d.length();
    if (dist < 1e-9) return;
    // XPBD-style correction split evenly between the two particles.
    const diff = (dist - this.restDistance) / dist;
    const k = 0.5 * this.stiffness;
    pa.addScaledVector(_d, diff * k);
    pb.addScaledVector(_d, -diff * k);
  }
}

/**
 * Clamp a simulated tip so the bone never rotates more than `maxAngleRad`
 * away from its rest direction. Stricter and cheaper than the chord-based
 * amplitude envelope for killing stretch artifacts.
 */
export function clampAngle(
  tip: THREE.Vector3,
  parentPos: THREE.Vector3,
  restDir: THREE.Vector3,
  boneLength: number,
  maxAngleRad: number,
): void {
  _d.subVectors(tip, parentPos);
  const len = _d.length();
  if (len < 1e-9) return;
  _d.multiplyScalar(1 / len);
  const cosA = Math.min(1, Math.max(-1, _d.dot(restDir)));
  const ang = Math.acos(cosA);
  if (ang > maxAngleRad) {
    // Slerp current dir toward rest dir so the angle equals the cap.
    const t = 1 - maxAngleRad / ang;
    const sinA = Math.sin(ang);
    if (sinA < 1e-9) {
      tip.copy(parentPos).addScaledVector(restDir, boneLength);
      return;
    }
    const w0 = Math.sin((1 - t) * ang) / sinA;
    const w1 = Math.sin(t * ang) / sinA;
    _d.multiplyScalar(w0).addScaledVector(restDir, w1).normalize();
    tip.copy(parentPos).addScaledVector(_d, boneLength);
  }
}
