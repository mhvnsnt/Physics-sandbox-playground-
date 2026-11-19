/**
 * Measurement script (scratch, not shipped): drives the CURRENT solver in
 * the clone with the restudy-reconstruction gait and prints every metric
 * the new test will assert. Run: tsx measure.ts
 */
import * as THREE from 'three';
import { JiggleBoneSystem } from './src/physics/jiggle/JiggleBoneSystem.ts';
import { resolveProfile, STAR_PROFILE, FEMALE_ROSTER_SCALE, JiggleCharacterProfile } from './src/physics/jiggle/JiggleProfiles.ts';

const F_ROLL = 0.94;              // Hz — restudy back-half dominant / prior pelvis rhythm
const F_BOUNCE = 2 * F_ROLL;      // pelvis vertical = 2 cycles per stride (roll = 1)
const SWAY = 0.033;               // m ±3.3 cm (prior study pelvis (a))
const BOUNCE = 0.0195;            // m ±1.95 cm → 3.9 cm p2p (restudy pelvis hip-point bounce)
const ROLL = 5 * Math.PI / 180;   // ±5° (prior study pelvis (d), 10° p2p)
const DT = 1 / 60;
const DUR = 14;

/** Cheek-apex surface offset, glute-bone local: outward + down + back from
 *  the bone origin (origin x=±0.11 → apex lever 0.17 m from midline). */
const SURF_L = new THREE.Vector3(-0.06, -0.03, -0.04);
const SURF_R = new THREE.Vector3(0.06, -0.03, -0.04);

function p95p5(a: number[]): number {
  const s = [...a].sort((x, y) => x - y);
  const q = (p: number) => s[Math.min(s.length - 1, Math.max(0, Math.floor(p * s.length)))];
  return q(0.95) - q(0.05);
}

/** LSQ fit of a*sin(wt)+b*cos(wt) at known w; returns {amp, phaseDeg} for
 *  the signal expressed as amp*sin(wt + phase). */
function fitAt(ts: number[], ysIn: number[], w: number) {
  const mean = ysIn.reduce((a, b) => a + b, 0) / ysIn.length;
  const ys = ysIn.map((y) => y - mean); // demean: no constant regressor
  let ss = 0, cc = 0, sc = 0, ys2 = 0, yc = 0;
  for (let i = 0; i < ts.length; i++) {
    const s = Math.sin(w * ts[i]), c = Math.cos(w * ts[i]);
    ss += s * s; cc += c * c; sc += s * c; ys2 += ys[i] * s; yc += ys[i] * c;
  }
  const det = ss * cc - sc * sc;
  const a = (ys2 * cc - yc * sc) / det;
  const b = (yc * ss - ys2 * sc) / det;
  return { amp: Math.hypot(a, b), phaseDeg: Math.atan2(b, a) * 180 / Math.PI };
}

function wrap180(d: number) { while (d > 180) d -= 360; while (d < -180) d += 360; return d; }

/** Two-frequency LSQ: fits sin/cos at w1 AND w2 jointly (normal equations,
 *  4x4 solve by Gaussian elimination); returns the w1 component per cheek
 *  so the roll component's phase is not swamped by the bounce harmonic. */
function fitTwoFreq(ts: number[], ysIn: number[], w1: number, w2: number) {
  const mean = ysIn.reduce((a, b) => a + b, 0) / ysIn.length;
  const ys = ysIn.map((y) => y - mean); // demean: no constant regressor
  const basis = (t: number) => [Math.sin(w1 * t), Math.cos(w1 * t), Math.sin(w2 * t), Math.cos(w2 * t)];
  const A = Array.from({ length: 4 }, () => new Array(4).fill(0));
  const v = new Array(4).fill(0);
  for (let i = 0; i < ts.length; i++) {
    const b = basis(ts[i]);
    for (let r = 0; r < 4; r++) { for (let c = 0; c < 4; c++) A[r][c] += b[r] * b[c]; v[r] += ys[i] * b[r]; }
  }
  for (let c = 0; c < 4; c++) {
    let piv = c; for (let r = c + 1; r < 4; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    [A[c], A[piv]] = [A[piv], A[c]]; [v[c], v[piv]] = [v[piv], v[c]];
    for (let r = c + 1; r < 4; r++) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 4; k++) A[r][k] -= f * A[c][k]; v[r] -= f * v[c];
    }
  }
  const x = new Array(4).fill(0);
  for (let r = 3; r >= 0; r--) { let s = v[r]; for (let k = r + 1; k < 4; k++) s -= A[r][k] * x[k]; x[r] = s / A[r][r]; }
  return { amp: Math.hypot(x[0], x[1]), phaseDeg: Math.atan2(x[1], x[0]) * 180 / Math.PI };
}

function runProfile(profile: JiggleCharacterProfile) {
  const resolved = resolveProfile(profile);
  const root = new THREE.Bone(); root.name = 'Root';
  const hips = new THREE.Bone(); hips.name = 'Hips';
  hips.position.set(0, 1, 0); root.add(hips);
  const mk = (pos: [number, number, number], name: string) => {
    const b = new THREE.Bone(); b.name = name; b.position.set(...pos); hips.add(b); return b;
  };
  const gluteL = mk([-0.11, 0.02, -0.09], 'Glute_L');
  const gluteR = mk([0.11, 0.02, -0.09], 'Glute_R');
  const thighL = mk([-0.10, -0.08, -0.02], 'Thigh_L');
  const thighR = mk([0.10, -0.08, -0.02], 'Thigh_R');
  root.updateMatrixWorld(true);
  const sys = new JiggleBoneSystem();
  sys.addBone({ bone: gluteL, area: 'glutes', params: resolved.glutes });
  sys.addBone({ bone: gluteR, area: 'glutes', params: resolved.glutes });
  sys.addBone({ bone: thighL, area: 'thighs', params: resolved.thighs });
  sys.addBone({ bone: thighR, area: 'thighs', params: resolved.thighs });
  sys.constrainPair(0, 1, 0.8);
  sys.step(DT);
  const restL = gluteL.position.clone();
  const restR = gluteR.position.clone();
  const w = new THREE.Vector3(); const r = new THREE.Vector3();
  const rows: any[] = [];
  for (let i = 0; i <= DUR / DT; i++) {
    const t = i * DT;
    hips.position.x = SWAY * Math.sin(2 * Math.PI * F_ROLL * t);
    hips.position.y = 1 + BOUNCE * Math.sin(2 * Math.PI * F_BOUNCE * t);
    hips.rotation.z = ROLL * Math.sin(2 * Math.PI * F_ROLL * t);
    hips.updateMatrixWorld(true);
    sys.step(DT);
    root.updateMatrixWorld(true);
    const surf = (b: THREE.Bone, off: THREE.Vector3) => b.localToWorld(w.copy(off));
    const rig = (rest: THREE.Vector3, off: THREE.Vector3) => r.copy(rest).add(off).applyMatrix4(hips.matrixWorld);
    rows.push({
      t,
      sL: [...surf(gluteL, SURF_L)] as number[], sR: [...surf(gluteR, SURF_R)] as number[],
      rL: [...rig(restL, SURF_L)] as number[], rR: [...rig(restR, SURF_R)] as number[],
    });
  }
  const st = rows.filter((x) => x.t > 9);
  const ts = st.map((x) => x.t);
  const get = (k: string, idx: number) => st.map((x) => x[k][idx]);
  const wR = 2 * Math.PI * F_ROLL;
  const diff = st.map((x) => x.sL[1] - x.sR[1]);
  const diffRig = st.map((x) => x.rL[1] - x.rR[1]);
  const fitDiff = fitAt(ts, diff, wR);
  const fitDiffRig = fitAt(ts, diffRig, wR);
  const lagMs = Math.abs(wrap180(fitDiff.phaseDeg - fitDiffRig.phaseDeg)) / 360 / F_ROLL * 1000;
  const fitL = fitTwoFreq(ts, get('sL', 1), wR, 2 * wR);
  const fitR = fitTwoFreq(ts, get('sR', 1), wR, 2 * wR);
  const phaseDiffLR = Math.abs(wrap180(fitL.phaseDeg - fitR.phaseDeg));
  const out: any = {
    profile: profile.characterId,
    cheekVertP2pCm: { L: +(p95p5(get('sL', 1)) * 100).toFixed(2), R: +(p95p5(get('sR', 1)) * 100).toFixed(2) },
    rigidVertP2pCm: { L: +(p95p5(get('rL', 1)) * 100).toFixed(2), R: +(p95p5(get('rR', 1)) * 100).toFixed(2) },
    ratioVsPelvisBounce39: {
      L: +(p95p5(get('sL', 1)) / 0.039).toFixed(3), R: +(p95p5(get('sR', 1)) / 0.039).toFixed(3),
    },
    trackRatioVert: {
      L: +(p95p5(get('sL', 1)) / p95p5(get('rL', 1))).toFixed(3), R: +(p95p5(get('sR', 1)) / p95p5(get('rR', 1))).toFixed(3),
    },
    trackRatioLat: {
      L: +(p95p5(get('sL', 0)) / p95p5(get('rL', 0))).toFixed(3), R: +(p95p5(get('sR', 0)) / p95p5(get('rR', 0))).toFixed(3),
    },
    diffVertP2pCm: +(p95p5(diff) * 100).toFixed(2),
    phaseDiffLRdeg_rollComponent: +phaseDiffLR.toFixed(1),
    rollCompAmpCm: { L: +(fitL.amp * 100).toFixed(2), R: +(fitR.amp * 100).toFixed(2) },
    diffFitAmpCm: +(fitDiff.amp * 100).toFixed(2),
    diffP2pHalfCm: +(p95p5(diff) / 2 * 100).toFixed(2),
    lagDiffVsRigidMs: +lagMs.toFixed(1),
  };
  // static sag: fresh system, no drive, 3 s
  const sys2 = new JiggleBoneSystem();
  const root2 = new THREE.Bone(); const hips2 = new THREE.Bone();
  hips2.position.set(0, 1, 0); root2.add(hips2);
  const g2 = new THREE.Bone(); g2.position.set(-0.11, 0.02, -0.09); hips2.add(g2);
  root2.updateMatrixWorld(true);
  sys2.addBone({ bone: g2, area: 'glutes', params: resolved.glutes });
  let sagSum = 0, sagN = 0;
  const w2 = new THREE.Vector3(); const restW = new THREE.Vector3();
  g2.getWorldPosition(restW);
  for (let i = 0; i <= 3 / DT; i++) {
    hips2.updateMatrixWorld(true);
    sys2.step(DT); root2.updateMatrixWorld(true);
    if (i * DT > 2) { g2.localToWorld(w2.copy(SURF_L)); sagSum += w2.distanceTo(new THREE.Vector3(restW.x + SURF_L.x, restW.y + SURF_L.y, restW.z + SURF_L.z)); sagN++; }
  }
  out.restSagCm = +(sagSum / sagN * 100).toFixed(3);
  return out;
}

console.log(JSON.stringify(runProfile(STAR_PROFILE), null, 1));
console.log(JSON.stringify(runProfile(FEMALE_ROSTER_SCALE), null, 1));
