/**
 * JiggleBoneSystem — spring-bone secondary-motion simulation.
 *
 * Model (VRM Spring Bone style, verlet integration in world space):
 * each jiggle bone tracks a simulated tip position with inertia. The tip's
 * rest position rides the parent bone's animation; the simulated tip lags
 * behind with spring overshoot — the classic Tekken/VRM spring-bone behavior.
 * Body motion is what excites the system: fast parent movement -> visible lag
 * and settle. Gravity adds natural sag along the parent's down axis.
 *
 * Per substep:
 *   vel       = (pos - prev) * (1 - dragForce)
 *   posNext   = pos + vel + gravity * gravityPower * h^2
 *   posNext   = lerp(posNext, restWorld, 1 - exp(-stiffness * h))
 *   posNext   = parentPos + normalize(posNext - parentPos) * boneLength
 *   offset    = parentWorldInverse * pos - restLocal   (written to the bone)
 *
 * Units: meters, seconds. Verlet + drag is unconditionally stable for the
 * parameter ranges in JiggleAreas; a NaN guard still protects the skeleton.
 *
 * JIGGLE PHYSICS 2.0 (2026-10-19): adds KawaiiPhysics-ported systems —
 * per-bone sphere/capsule colliders (JiggleColliders), XPBD distance
 * constraints between paired bones (JiggleConstraints.DistanceConstraint),
 * and explicit per-bone angular limits (JiggleConstraints.clampAngle).
 * See third-party/kawaiiphysics/PORT-NOTES.md.
 *
 * 2026-11-08 (glute-motion study application): per-bone PHASE LAG. When a
 * bone's params carry phaseLagSec > 0 (coupled follower areas — thighs
 * behind glutes, see AREA_COUPLINGS in JiggleProfiles), the spring chases a
 * delayed copy of the animated rest position from a per-bone history ring,
 * so the follower tissue physically trails its leader instead of moving in
 * lockstep. Bones with phaseLagSec = 0 are bit-identical to before.
 */
import * as THREE from 'three';
import { ResolvedJiggleParams, JiggleAreaId } from './JiggleAreas';
import { JiggleColliderBase } from './JiggleColliders';
import { DistanceConstraint, clampAngle } from './JiggleConstraints';

export interface JiggleBoneBinding {
  /** Jiggle bone whose local position we write each frame. */
  bone: THREE.Bone;
  /** Area driving this bone's parameters. */
  area: JiggleAreaId;
  params: ResolvedJiggleParams;
  /** Collision volumes (authored in the parent bone's local space). */
  colliders?: JiggleColliderBase[];
  /** Hard cap on rotation away from rest, radians (default 0.6). */
  maxAngleRad?: number;
}

interface JiggleBoneState {
  binding: JiggleBoneBinding;
  restLocal: THREE.Vector3;
  restDir: THREE.Vector3; // rest direction, parent-local, normalized
  boneLength: number;
  pos: THREE.Vector3; // simulated tip, world space
  prev: THREE.Vector3; // previous tip, world space
  initialized: boolean;
  /** Ring of recent rest positions (world), for the phase-lag drive. */
  restHistory: THREE.Vector3[];
  restHistoryHead: number; // next write index
  restHistoryCount: number; // valid entries, <= REST_HISTORY_LEN
}

/** Depth of the per-bone rest-position history ring (substeps). At the
 *  default 2 substeps x 60 fps this covers ~0.27 s — well past the largest
 *  coupling lag in AREA_COUPLINGS (0.05 s). */
const REST_HISTORY_LEN = 32;

const _rest = new THREE.Vector3();
const _driveRest = new THREE.Vector3();
const _parentPos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _inv = new THREE.Matrix4();
const _grav = new THREE.Vector3(0, -9.81, 0);

export class JiggleBoneSystem {
  private states: JiggleBoneState[] = [];
  /** Physics substeps per frame. */
  substeps = 2;

  addBone(binding: JiggleBoneBinding): void {
    const bone = binding.bone;
    bone.updateWorldMatrix(true, false);
    const restLocal = bone.position.clone();
    const boneLength = Math.max(1e-4, restLocal.length());
    _rest.copy(restLocal).applyMatrix4(bone.parent ? bone.parent.matrixWorld : new THREE.Matrix4());
    const restDir = restLocal.clone();
    if (restDir.lengthSq() > 1e-12) restDir.normalize();
    else restDir.set(0, 0, -1);
    this.states.push({
      binding,
      restLocal,
      restDir,
      boneLength,
      pos: _rest.clone(),
      prev: _rest.clone(),
      initialized: false,
      restHistory: Array.from({ length: REST_HISTORY_LEN }, () => new THREE.Vector3()),
      restHistoryHead: 0,
      restHistoryCount: 0,
    });
  }

  removeBone(bone: THREE.Bone): void {
    this.states = this.states.filter((s) => s.binding.bone !== bone);
  }

  clear(): void {
    this.states = [];
  }

  get boneCount(): number {
    return this.states.length;
  }

  /**
   * Step the simulation. Call AFTER the skeleton's animation pose is applied
   * for this frame, BEFORE render.
   */
  /** XPBD distance constraints between paired bones (e.g. breast L/R). */
  constraints: DistanceConstraint[] = [];

  /** Pair two added bones with a cohesion constraint (call after addBone x2). */
  constrainPair(ia: number, ib: number, stiffness = 0.5): void {
    const a = this.states[ia];
    const b = this.states[ib];
    if (!a || !b) return;
    const pa = a.binding.bone.parent;
    const pb = b.binding.bone.parent;
    let restDist = 0.2;
    if (pa && pb) {
      pa.updateWorldMatrix(true, false);
      pb.updateWorldMatrix(true, false);
      _rest.copy(a.restLocal).applyMatrix4(pa.matrixWorld);
      _parentPos.copy(b.restLocal).applyMatrix4(pb.matrixWorld);
      restDist = _rest.distanceTo(_parentPos);
    }
    this.constraints.push(new DistanceConstraint(ia, ib, restDist, stiffness));
  }

  step(dt: number): void {
    const sub = Math.max(1, this.substeps);
    const h = Math.min(dt, 1 / 20) / sub; // clamp huge steps (tab-switch)
    for (let s = 0; s < sub; s++) {
      for (const st of this.states) this.stepBone(st, h);
      this.resolveCollisions();
      this.solveConstraints();
    }
    for (const st of this.states) this.writeBone(st);
  }

  /** Push simulated tips out of collision volumes. */
  private resolveCollisions(): void {
    for (const st of this.states) {
      const cols = st.binding.colliders;
      if (!cols || cols.length === 0) continue;
      const parent = st.binding.bone.parent;
      if (!parent) continue;
      parent.updateWorldMatrix(true, false);
      for (const c of cols) {
        if (c.resolve(st.pos, parent.matrixWorld)) {
          // kill inward velocity so tissue rests on the surface
          _dir.subVectors(st.pos, st.prev);
          st.prev.copy(st.pos).addScaledVector(_dir, -0.2);
        }
      }
    }
  }

  /** XPBD iterations over the distance constraints. */
  private solveConstraints(): void {
    const positions = this.states.map((st) => st.pos);
    for (let i = 0; i < 3; i++) {
      for (const c of this.constraints) c.solve(positions);
    }
  }

  private stepBone(st: JiggleBoneState, h: number): void {
    const { binding } = st;
    const p = binding.params;
    const parent = binding.bone.parent;
    if (!parent) return;
    parent.updateWorldMatrix(true, false);

    // rest tip in world space (rides the animation)
    _rest.copy(st.restLocal).applyMatrix4(parent.matrixWorld);
    _parentPos.setFromMatrixPosition(parent.matrixWorld);

    if (!st.initialized) {
      st.pos.copy(_rest);
      st.prev.copy(_rest);
      // prefill the lag history with the current rest: no startup transient
      for (const v of st.restHistory) v.copy(_rest);
      st.restHistoryHead = 0;
      st.restHistoryCount = 0;
      st.initialized = true;
    }

    // phase lag (coupled follower areas): chase a delayed copy of the rest
    // position so this tissue trails its leader area by phaseLagSec.
    let driveRest = _rest;
    if (p.phaseLagSec > 0) {
      const hist = st.restHistory;
      hist[st.restHistoryHead].copy(_rest);
      st.restHistoryHead = (st.restHistoryHead + 1) % REST_HISTORY_LEN;
      st.restHistoryCount = Math.min(st.restHistoryCount + 1, REST_HISTORY_LEN);
      const delaySteps = Math.min(
        st.restHistoryCount - 1, Math.round(p.phaseLagSec / h));
      const idx = (st.restHistoryHead - 1 - delaySteps + REST_HISTORY_LEN) % REST_HISTORY_LEN;
      _driveRest.copy(hist[idx]);
      driveRest = _driveRest;
    }

    // verlet inertia, damped by dragForce
    const drag = THREE.MathUtils.clamp(p.damping, 0, 0.99);
    const vx = (st.pos.x - st.prev.x) * (1 - drag);
    const vy = (st.pos.y - st.prev.y) * (1 - drag);
    const vz = (st.pos.z - st.prev.z) * (1 - drag);
    st.prev.copy(st.pos);
    const h2 = h * h;
    st.pos.x += vx + _grav.x * p.gravity * h2;
    st.pos.y += vy + _grav.y * p.gravity * h2;
    st.pos.z += vz + _grav.z * p.gravity * h2;

    // stiffness: pull toward the (possibly phase-lagged) rest position
    // (frame-rate independent)
    const t = 1 - Math.exp(-p.stiffness * h);
    st.pos.lerp(driveRest, THREE.MathUtils.clamp(t, 0, 1));

    // preserve bone length (rigid spring-bone link)
    _dir.subVectors(st.pos, _parentPos);
    const d = _dir.length();
    if (d > 1e-9) {
      st.pos.copy(_parentPos).addScaledVector(_dir, st.boneLength / d);
    } else {
      st.pos.copy(_rest);
    }

    // amplitude clamp: limit the ANGULAR swing so the tip's chord distance from
    // rest never exceeds the authored envelope (compatible with the rigid link).
    _dir.subVectors(st.pos, _parentPos);
    const curLen = _dir.length();
    if (curLen > 1e-9) {
      _dir.multiplyScalar(1 / curLen);
      _tmpDir.subVectors(_rest, _parentPos).normalize(); // rest direction
      const cosAng = THREE.MathUtils.clamp(_dir.dot(_tmpDir), -1, 1);
      const ang = Math.acos(cosAng);
      const L = st.boneLength;
      const chord = 2 * L * Math.sin(ang / 2);
      if (chord > p.amplitude && ang > 1e-6) {
        const targetAng = 2 * Math.asin(Math.min(1, p.amplitude / (2 * L)));
        const t = THREE.MathUtils.clamp(1 - targetAng / ang, 0, 1);
        // slerp current dir toward rest dir by t
        const sinAng = Math.sin(ang);
        const w0 = Math.sin((1 - t) * ang) / sinAng;
        const w1 = Math.sin(t * ang) / sinAng;
        _dir.multiplyScalar(w0).addScaledVector(_tmpDir, w1).normalize();
        st.pos.copy(_parentPos).addScaledVector(_dir, L);
        // bleed the outward velocity so it doesn't stick at the envelope wall
        _tmpDir.subVectors(st.pos, st.prev);
        const vn = _dir.dot(_tmpDir);
        if (vn > 0) st.prev.addScaledVector(_dir, vn * 0.5);
      }
    }

    // 2.0: explicit angular limit — the hard stop against rubber-hose stretch.
    // restDir is parent-local; transform it by the parent's world rotation.
    {
      const pw = st.binding.bone.parent ? st.binding.bone.parent.matrixWorld : new THREE.Matrix4();
      _parentPos.setFromMatrixPosition(pw);
      _tmpDir.copy(st.restDir).transformDirection(pw);
    }
    clampAngle(st.pos, _parentPos, _tmpDir, st.boneLength, st.binding.maxAngleRad ?? 0.6);

    if (!Number.isFinite(st.pos.x + st.pos.y + st.pos.z)) {
      st.pos.copy(_rest);
      st.prev.copy(_rest);
    }
  }

  private writeBone(st: JiggleBoneState): void {
    const parent = st.binding.bone.parent;
    if (!parent) return;
    _inv.copy(parent.matrixWorld).invert();
    _dir.copy(st.pos).applyMatrix4(_inv);
    st.binding.bone.position.copy(_dir);
  }

  /** Excite the system (e.g. landing impacts) — world-space velocity kick. */
  impulse(direction: THREE.Vector3, strength: number): void {
    for (const st of this.states) {
      st.prev.addScaledVector(direction, -strength / st.binding.params.mass);
    }
  }

  /** Reset all bones to rest (e.g. on teleport / pose snap). */
  reset(): void {
    for (const st of this.states) st.initialized = false;
  }

  /** Current per-bone displacements (meters), for debugging / UI readouts. */
  getDisplacements(): Map<THREE.Bone, number> {
    const out = new Map<THREE.Bone, number>();
    for (const st of this.states) {
      _rest.copy(st.restLocal).applyMatrix4(
        st.binding.bone.parent ? st.binding.bone.parent.matrixWorld : new THREE.Matrix4(),
      );
      out.set(st.binding.bone, st.pos.distanceTo(_rest));
    }
    return out;
  }
}
