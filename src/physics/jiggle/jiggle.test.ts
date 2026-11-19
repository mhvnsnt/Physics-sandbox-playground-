/**
 * Jiggle system tests — run with: npx tsx src/physics/jiggle/jiggle.test.ts
 * Plain asserts, no framework (matches repo's node-script test style).
 */
import * as THREE from 'three';
import { JiggleBoneSystem } from './JiggleBoneSystem';
import {
  JIGGLE_AREAS, JiggleAreaId, deriveParams, areaForBone, GLUTE_STUDY_BAND,
} from './JiggleAreas';
import { SphereCollider, CapsuleCollider } from './JiggleColliders';
import { DistanceConstraint, clampAngle } from './JiggleConstraints';
import {
  NEVER_JIGGLE_BONES, isNeverJiggleBone, validateJiggleTargeting,
} from './JiggleTargeting';
import {
  STAR_PROFILE, FEMALE_ROSTER_SCALE, MALE_FAT_ROSTER_SCALE, resolveProfile,
  AREA_COUPLINGS,
} from './JiggleProfiles';

let passed = 0;
let failed = 0;
function assert(cond: boolean, name: string, detail = '') {
  if (cond) { passed++; console.log(`  ok - ${name}`); }
  else { failed++; console.log(`  FAIL - ${name} ${detail}`); }
}

/** Minimal bone chain: root -> parent -> jiggleBone */
function makeChain() {
  const root = new THREE.Bone(); root.name = 'Root';
  const parent = new THREE.Bone(); parent.name = 'Hips';
  parent.position.set(0, 1, 0); root.add(parent);
  const jig = new THREE.Bone(); jig.name = 'Jiggle_Glute';
  jig.position.set(0, 0.1, -0.08); parent.add(jig);
  root.updateMatrixWorld(true);
  return { root, parent, jig };
}

function stepFrames(sys: JiggleBoneSystem, n: number, dt = 1 / 60) {
  for (let i = 0; i < n; i++) sys.step(dt);
}

console.log('== deriveParams curves ==');
{
  const def = JIGGLE_AREAS.glutes;
  const lean = deriveParams(def, { fat: 0.1, muscle: 0.1 });
  const fat = deriveParams(def, { fat: 0.9, muscle: 0.1 });
  const muscled = deriveParams(def, { fat: 0.2, muscle: 0.9 });
  assert(fat.amplitude > lean.amplitude, 'fat raises amplitude', `${fat.amplitude} vs ${lean.amplitude}`);
  assert(fat.stiffness < lean.stiffness, 'fat lowers stiffness');
  assert(fat.damping < lean.damping, 'fat lowers damping');
  assert(fat.frequencyHz < lean.frequencyHz, 'fat lowers frequency (heavier = slower)');
  assert(muscled.stiffness > lean.stiffness, 'muscle raises stiffness');
  assert(muscled.amplitude < fat.amplitude, 'muscle tightens amplitude vs fat');
  assert(muscled.damping > lean.damping, 'muscle raises damping');
  assert(muscled.amplitude > 0, 'muscle still jiggles (never zero)');
}

console.log('== spring stability under impulse ==');
{
  const { jig } = makeChain();
  const sys = new JiggleBoneSystem();
  const params = deriveParams(JIGGLE_AREAS.glutes, { fat: 0.95, muscle: 0.3 }, 1.25);
  sys.addBone({ bone: jig, area: 'glutes', params });
  sys.step(1 / 60);
  sys.impulse(new THREE.Vector3(0, -1, 0), 3.0); // hard downward kick
  let maxDisp = 0; let nan = false;
  for (let i = 0; i < 600; i++) {
    sys.step(1 / 60);
    const d = sys.getDisplacements().get(jig) ?? 0;
    if (!Number.isFinite(d)) nan = true;
    maxDisp = Math.max(maxDisp, d);
  }
  assert(!nan, 'no NaN after 600 frames post-impulse');
  assert(maxDisp <= params.amplitude + 1e-6, 'displacement bounded by amplitude', `max=${maxDisp}`);
  // gravity sag means equilibrium displacement is non-zero; check the
  // OSCILLATION settles (displacement converges to a constant)
  const tail: number[] = [];
  for (let i = 0; i < 60; i++) {
    sys.step(1 / 60);
    tail.push(sys.getDisplacements().get(jig) ?? 0);
  }
  const mean = tail.reduce((a, b) => a + b, 0) / tail.length;
  const variance = tail.reduce((a, b) => a + (b - mean) * (b - mean), 0) / tail.length;
  assert(variance < 1e-8, 'oscillation settles (damped to equilibrium)', `var=${variance}`);
}

console.log('== fat mass monotonicity ==');
{
  const mk = (fat: number) => {
    const { jig } = makeChain();
    const sys = new JiggleBoneSystem();
    sys.addBone({ bone: jig, area: 'glutes', params: deriveParams(JIGGLE_AREAS.glutes, { fat, muscle: 0.2 }) });
    sys.step(1 / 60);
    sys.impulse(new THREE.Vector3(1, 0, 0), 2.0);
    let peak = 0;
    for (let i = 0; i < 120; i++) { sys.step(1 / 60); peak = Math.max(peak, sys.getDisplacements().get(jig) ?? 0); }
    return peak;
  };
  const low = mk(0.2), high = mk(0.9);
  assert(high > low, 'higher fat mass -> larger peak displacement', `low=${low} high=${high}`);
}

console.log('== body motion excites the system ==');
{
  const { parent, jig } = makeChain();
  const sys = new JiggleBoneSystem();
  sys.addBone({ bone: jig, area: 'glutes', params: deriveParams(JIGGLE_AREAS.glutes, { fat: 0.9, muscle: 0.3 }) });
  sys.step(1 / 60);
  let maxDisp = 0;
  // bounce the parent up/down (no impulses) — motion alone must jiggle
  for (let i = 0; i < 180; i++) {
    const t = i / 60;
    parent.position.y = 1 + Math.sin(t * 2 * Math.PI * 3) * 0.15;
    parent.updateMatrixWorld(true);
    sys.step(1 / 60);
    maxDisp = Math.max(maxDisp, sys.getDisplacements().get(jig) ?? 0);
  }
  assert(maxDisp > 0.005, 'parent motion alone produces jiggle', `max=${maxDisp}`);
}

console.log('== profiles ==');
{
  const star = resolveProfile(STAR_PROFILE);
  const fem = resolveProfile(FEMALE_ROSTER_SCALE);
  const maleFat = resolveProfile(MALE_FAT_ROSTER_SCALE);
  assert(star.glutes.amplitude > fem.glutes.amplitude, 'Star glutes jiggler than female default');
  assert(star.thighs.amplitude > fem.thighs.amplitude, 'Star thighs jiggler than female default');
  assert(maleFat.belly.amplitude > fem.belly.amplitude, 'male-fat belly jiggler than female default');
  assert(maleFat.pectorals.stiffness > 0 && maleFat.pectorals.amplitude > 0, 'male-fat pecs jiggle (muscle+fat)');
  assert(star.mammary.frequencyHz > 0 && star.mammary.frequencyHz < 10, 'sane mammary frequency', `${star.mammary.frequencyHz}`);
}

console.log('== areaForBone ==');
{
  const cases: [string, JiggleAreaId | null][] = [
    ['Hips', 'hips'], ['Jiggle_Glute_L', 'glutes'], ['UpLeg_R', 'thighs'],
    ['Spine2', 'pectorals'], ['LeftBreast', 'mammary'], ['Spine1', 'belly'],
    ['UpperArm_L', 'upperArms'], ['Leg_R', 'calves'], ['Head', null],
  ];
  for (const [name, want] of cases) {
    assert(areaForBone(name) === want, `areaForBone(${name}) = ${want}`, `got ${areaForBone(name)}`);
  }
}

console.log('== colliders ==');
{
  const { jig } = makeChain();
  const sys = new JiggleBoneSystem();
  const params = deriveParams(JIGGLE_AREAS.mammary, { fat: 0.9, muscle: 0.1 }, 1.25);
  // collider centered on the rest tip: any simulated motion gets pushed out
  const col = new SphereCollider(new THREE.Vector3(0, 0.1, -0.08), 0.05);
  sys.addBone({ bone: jig, area: 'mammary', params, colliders: [col] });
  sys.impulse(new THREE.Vector3(0, 0, -1), 5.0);
  let nan = false;
  for (let i = 0; i < 120; i++) {
    sys.step(1 / 60);
    const d = sys.getDisplacements().get(jig) ?? 0;
    if (!Number.isFinite(d)) nan = true;
  }
  assert(!nan, 'no NaN with collider active');
}
{
  // capsule resolve pushes a point out to the radius
  const cap = new CapsuleCollider(
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 0.1);
  const p = new THREE.Vector3(0, 0.5, 0.05);
  const hit = cap.resolve(p, new THREE.Matrix4());
  assert(hit, 'capsule detects interior point');
  assert(Math.abs(p.z - 0.1) < 1e-6, 'capsule pushes out to radius', `z=${p.z}`);
  const q = new THREE.Vector3(0, 0.5, 0.5);
  assert(!cap.resolve(q, new THREE.Matrix4()), 'capsule ignores exterior point');
}

console.log('== constraints ==');
{
  const a = new THREE.Vector3(0, 0, 0);
  const b = new THREE.Vector3(0.3, 0, 0);
  const c = new DistanceConstraint(0, 1, 0.2, 1.0);
  c.solve([a, b]);
  const d = a.distanceTo(b);
  assert(Math.abs(d - 0.2) < 1e-6, 'distance constraint restores rest distance', `d=${d}`);
}
{
  // paired bones stay cohesive under opposing impulses
  const root = new THREE.Bone();
  const parent = new THREE.Bone(); parent.position.set(0, 1, 0); root.add(parent);
  const j1 = new THREE.Bone(); j1.position.set(-0.1, 0.1, 0); parent.add(j1);
  const j2 = new THREE.Bone(); j2.position.set(0.1, 0.1, 0); parent.add(j2);
  root.updateMatrixWorld(true);
  const sys = new JiggleBoneSystem();
  const p = deriveParams(JIGGLE_AREAS.mammary, { fat: 0.9, muscle: 0.1 }, 1.25);
  sys.addBone({ bone: j1, area: 'mammary', params: p });
  sys.addBone({ bone: j2, area: 'mammary', params: p });
  sys.constrainPair(0, 1, 0.8);
  sys.step(1 / 60);
  sys.impulse(new THREE.Vector3(-1, 0, 0), 4.0);
  let maxSep = 0;
  for (let i = 0; i < 120; i++) {
    sys.step(1 / 60);
    const d1 = sys.getDisplacements().get(j1) ?? 0;
    const d2 = sys.getDisplacements().get(j2) ?? 0;
    maxSep = Math.max(maxSep, Math.abs(d1 - d2));
  }
  assert(maxSep < 0.2, 'paired bones stay cohesive', `maxSep=${maxSep}`);
}
{
  // angular clamp kills rubber-hose stretch
  const tip = new THREE.Vector3(10, 0, 0); // 90 deg off rest
  const parentPos = new THREE.Vector3(0, 0, 0);
  const restDir = new THREE.Vector3(0, 1, 0);
  clampAngle(tip, parentPos, restDir, 1.0, 0.5);
  const ang = Math.acos(
    Math.min(1, Math.max(-1, tip.clone().sub(parentPos).normalize().dot(restDir))));
  assert(ang <= 0.5 + 1e-6, 'angle clamp caps rotation', `ang=${ang}`);
  assert(Math.abs(tip.distanceTo(parentPos) - 1.0) < 1e-6, 'angle clamp preserves length');
}

console.log('== targeting law ==');
{
  assert(isNeverJiggleBone('Head'), 'Head is never-jiggle');
  assert(isNeverJiggleBone('Neck'), 'Neck is never-jiggle');
  assert(isNeverJiggleBone('hair_puff_L'), 'hair is never-jiggle');
  assert(!isNeverJiggleBone('Spine2'), 'Spine2 may jiggle');
  assert(!isNeverJiggleBone('Hips'), 'Hips may jiggle');
  // face exclusion: a jiggle weight above the neck plane is a violation
  const jw = new Map([[7, [{ bone: 'Jiggle_Breast.L', weight: 0.4 }]]]);
  const pb = new Map([[7, 'Head']]);
  const vh = new Map([[7, 0.39]]);
  const v = validateJiggleTargeting(jw, pb, vh, 0.35);
  assert(v.length > 0, 'face jiggle weight is flagged', v.join('; '));
  const clean = validateJiggleTargeting(
    new Map([[3, [{ bone: 'Jiggle_Belly', weight: 0.5 }]]]),
    new Map([[3, 'Spine1']]),
    new Map([[3, 0.2]]),
    0.35,
  );
  assert(clean.length === 0, 'belly jiggle weight passes');
}

console.log('== glute-motion study: measured band (2026-11-08) ==');
{
  // MEASURED targets — docs/GLUTE-MOTION-STUDY-2026-11-08.md. The study's
  // STAR glutes were computed from the reel data; the roster default's gap
  // (amplitude 0.085 m) was the study's headline fix.
  const star = resolveProfile(STAR_PROFILE);
  const fem = resolveProfile(FEMALE_ROSTER_SCALE);
  const band = GLUTE_STUDY_BAND;
  assert(star.glutes.stiffness >= band.stiffness[0] && star.glutes.stiffness <= band.stiffness[1],
    'study band: Star glute stiffness in [1.3, 1.8]', `${star.glutes.stiffness}`);
  assert(star.glutes.damping >= band.damping[0] && star.glutes.damping <= band.damping[1],
    'study band: Star glute damping in [0.30, 0.38]', `${star.glutes.damping}`);
  assert(star.glutes.amplitude >= band.amplitudeMin,
    'study band: Star glute amplitude >= 0.11 m', `${star.glutes.amplitude}`);
  assert(star.glutes.gravity >= band.gravity[0] && star.glutes.gravity <= band.gravity[1],
    'study band: Star glute gravity in [1.3, 1.5]', `${star.glutes.gravity}`);
  assert(fem.glutes.amplitude >= 0.095 && fem.glutes.amplitude <= 0.10,
    'study fix: female-default glute amplitude raised to 0.095-0.10 m', `${fem.glutes.amplitude}`);
  assert(Math.abs(fem.glutes.stiffness - 2.1) < 0.15,
    'study fix: female-default glute stiffness kept ~2.1', `${fem.glutes.stiffness}`);
  assert(Math.abs(fem.glutes.damping - 0.38) < 0.03,
    'study fix: female-default glute damping kept ~0.38', `${fem.glutes.damping}`);
  const pureFat = deriveParams(JIGGLE_AREAS.glutes, { fat: 1, muscle: 0 });
  assert(pureFat.damping >= band.dampingFloor,
    'study floor: glute damping never below 0.28 (rings liquid)', `${pureFat.damping}`);
}

console.log('== mass & gravity laws (generalized to all areas) ==');
{
  // One law set for every area (2026-11-08 generalization of the study's
  // method): mass grows with fat AND muscle; sag scales with total mass.
  const def = JIGGLE_AREAS.belly;
  const base = deriveParams(def, { fat: 0.3, muscle: 0.3 });
  const fattier = deriveParams(def, { fat: 0.8, muscle: 0.3 });
  const musclier = deriveParams(def, { fat: 0.3, muscle: 0.9 });
  assert(fattier.mass > base.mass, 'mass grows with fat');
  assert(musclier.mass > base.mass, 'mass grows with muscle (dense tissue weighs)');
  assert(fattier.gravity > base.gravity, 'gravity sag grows with fat mass');
  assert(musclier.gravity > base.gravity, 'gravity sag grows with muscle mass');
  const thighs = deriveParams(JIGGLE_AREAS.thighs, { fat: 0.5, muscle: 0 });
  const arms = deriveParams(JIGGLE_AREAS.upperArms, { fat: 0.5, muscle: 0 });
  assert(thighs.mass > arms.mass, 'heavier area outweighs lighter area at equal inputs',
    `${thighs.mass} vs ${arms.mass}`);
  // reference point: at fat 0.5 / muscle 0 the mass multiplier is exactly 1
  assert(Math.abs(thighs.mass - JIGGLE_AREAS.thighs.baseMassKg) < 1e-9,
    'mass equals baseMassKg at the base definition point');
}

console.log('== area coupling: thighs follow glutes ==');
{
  const coupling = AREA_COUPLINGS.find((c) => c.follower === 'thighs' && c.leader === 'glutes');
  assert(!!coupling, 'thigh->glute coupling rule exists');
  for (const profile of [STAR_PROFILE, FEMALE_ROSTER_SCALE, MALE_FAT_ROSTER_SCALE]) {
    const r = resolveProfile(profile);
    const ratio = r.thighs.amplitude / r.glutes.amplitude;
    assert(ratio >= 0.60 && ratio <= 0.70,
      `${profile.characterId}: thigh amplitude coupled at 60-70% of glutes`, `${ratio}`);
    assert(r.thighs.phaseLagSec === 0,
      `${profile.characterId}: no artificial thigh phase lag (restudy 2026-11-09: surface in phase, ~-13 ms)`, `${r.thighs.phaseLagSec}`);
    assert(r.glutes.phaseLagSec === 0, `${profile.characterId}: glutes (leader) carry no lag`);
  }
}

console.log('== phase lag behavior ==');
{
  // Mechanism test: under a rotational step drive, a lagged bone's tip
  // stays FARTHER from the new rest than an identical unlagged bone's
  // (its spring is still chasing the pre-step rest), by the factor
  // exp(stiffness x lag) the delay implies — and it still settles.
  // (A stiff area is used so the chase time constant is short enough to
  // read the delay cleanly; the coupling VALUE, 40 ms, is asserted in the
  // coupling section above.)
  const mkSys = (lagSec: number) => {
    const { parent, jig } = makeChain();
    const sys = new JiggleBoneSystem();
    const params = deriveParams(JIGGLE_AREAS.calves, { fat: 0.2, muscle: 0.2 });
    params.phaseLagSec = lagSec;
    sys.addBone({ bone: jig, area: 'calves', params });
    sys.step(1 / 60);
    return { parent, jig, sys };
  };
  const plain = mkSys(0);
  const lagged = mkSys(0.04);
  for (const s of [plain, lagged]) {
    // 0.15 rad: the tip's chord travel (~0.019 m) stays INSIDE the calves
    // amplitude envelope (0.0237 m), so the response is pure spring chase —
    // above the envelope the hard clamp (correctly) converges both systems
    // identically and would mask the lag.
    s.parent.rotation.z = 0.15;
    s.parent.updateMatrixWorld(true);
  }
  let dPlain = 0; let dLagged = 0;
  // read EARLY (frame 6): the lag signature lives in the chase transient —
  // by ~frame 20 both systems have merged into the same gravity-sag
  // equilibrium and the ratio returns to 1.
  for (let i = 0; i < 6; i++) {
    plain.sys.step(1 / 60); lagged.sys.step(1 / 60);
    dPlain = plain.sys.getDisplacements().get(plain.jig) ?? 0;
    dLagged = lagged.sys.getDisplacements().get(lagged.jig) ?? 0;
  }
  assert(dLagged > dPlain * 1.10, 'lagged bone trails the rotational step drive',
    `lagged=${dLagged} plain=${dPlain}`);
  const tail: number[] = [];
  for (let i = 0; i < 300; i++) {
    lagged.sys.step(1 / 60);
    if (i >= 270) tail.push(lagged.sys.getDisplacements().get(lagged.jig) ?? 0);
  }
  const mean = tail.reduce((a, b) => a + b, 0) / tail.length;
  const variance = tail.reduce((a, b) => a + (b - mean) * (b - mean), 0) / tail.length;
  assert(variance < 1e-8, 'lagged bone still settles to equilibrium', `var=${variance}`);
}

console.log('== pelvis-roll differential (study rec. 6) ==');
{
  // MEASURED criterion: under a +-5 deg pelvis-roll drive at the study's
  // 0.94 Hz sway rhythm, each glute tip keeps >= 1.4 cm p2p vertical travel
  // and the L/R differential keeps >= 2.8 cm p2p (the study's measured
  // difference signal was 15.3 px ~ 2.88 cm p2p) — and the XPBD pair
  // cohesion pass must not cancel it (>= 90% survival vs cohesion off).
  // METRIC CORRECTION (2026-11-09 restudy fix): travel is measured as
  // ABSOLUTE tip travel, as this criterion always stated. The original
  // version measured tip-minus-rigid deflection, which the old iron-out
  // solver happened to inflate; the corrected force spring rides the
  // animation (deflection ~0 by design), so deflection no longer measures
  // travel at all.
  const rollRun = (cohesion: number | null) => {
    const root = new THREE.Bone(); root.name = 'Root';
    const parent = new THREE.Bone(); parent.name = 'Hips';
    parent.position.set(0, 1, 0); root.add(parent);
    const mk = (x: number, name: string) => {
      const b = new THREE.Bone(); b.name = name;
      b.position.set(x, 0.02, -0.09); parent.add(b); return b;
    };
    const L = mk(-0.11, 'Glute_L');
    const R = mk(0.11, 'Glute_R');
    root.updateMatrixWorld(true);
    const sys = new JiggleBoneSystem();
    const params = deriveParams(
      JIGGLE_AREAS.glutes, STAR_PROFILE.areas.glutes, STAR_PROFILE.intensity);
    sys.addBone({ bone: L, area: 'glutes', params });
    sys.addBone({ bone: R, area: 'glutes', params });
    if (cohesion !== null) sys.constrainPair(0, 1, cohesion);
    sys.step(1 / 60);
    const w = new THREE.Vector3();
    let minL = 1e9; let maxL = -1e9; let minD = 1e9; let maxD = -1e9;
    const F = 0.94; const AMP = 5 * Math.PI / 180; const DT = 1 / 60;
    for (let i = 0; i < 8 / DT; i++) {
      const t = i * DT;
      parent.rotation.z = AMP * Math.sin(2 * Math.PI * F * t);
      parent.updateMatrixWorld(true);
      sys.step(DT);
      root.updateMatrixWorld(true);
      if (t > 5) { // steady state only
        L.getWorldPosition(w);
        const yL = w.y;
        R.getWorldPosition(w);
        const yR = w.y;
        minL = Math.min(minL, yL); maxL = Math.max(maxL, yL);
        const d = yL - yR;
        minD = Math.min(minD, d); maxD = Math.max(maxD, d);
      }
    }
    return { sideP2p: maxL - minL, diffP2p: maxD - minD };
  };
  const withCohesion = rollRun(0.8);
  const without = rollRun(null);
  assert(withCohesion.sideP2p >= 0.014,
    'roll drive: per-side glute travel >= 1.4 cm p2p', `${withCohesion.sideP2p}`);
  assert(withCohesion.diffP2p >= 0.028,
    'roll drive: L/R differential >= 2.8 cm p2p', `${withCohesion.diffP2p}`);
  assert(withCohesion.diffP2p >= 0.9 * without.diffP2p,
    'roll drive: XPBD cohesion does not cancel the differential',
    `${withCohesion.diffP2p} vs ${without.diffP2p}`);
}

console.log('== glute-motion RESTUDY surface bands (2026-11-09) ==');
{
  // CORRECTED MEASUREMENTS — reel 2430215264052490 restudy: the cheek
  // SURFACE was silhouette-tracked directly this time (frontal f30-84).
  // Measured: per-cheek vertical travel L 5.22 / R 6.48 cm p2p = 1.3-1.7x
  // the pelvis hip-point bounce (3.9 cm) in the same frames, roll-driven;
  // L/R phase difference 152 deg (near anti-phase); cadence ~1 Hz, 1:1 vs
  // pelvis; back-segment dominant 0.94 Hz with phase -11 deg vs pelvis
  // bounce (lag ~ -13 ms — NO measurable tissue lag); autocorrelation
  // decay 0.17-0.23 s (no free ringing). The prior study's surface targets
  // (1.20-1.35x lateral overshoot, 80-130 ms lag) were spring-model
  // extrapolations and are NOT asserted anywhere anymore.
  //
  // Drive = frontal-segment reconstruction on the repo roll-test rig:
  // sway +-3.3 cm @ 0.94 Hz, pelvis roll +-5 deg @ 0.94 Hz (1 cycle per
  // stride), pelvis bounce +-1.95 cm @ 1.88 Hz (2 cycles per stride —
  // the standard gait structure; the short frontal window could not
  // resolve the bounce frequency, so the test asserts the roll-frequency
  // relationships the restudy DID measure and the bounce amplitude it
  // measured, 3.9 cm p2p). Surface points are cheek apices: bone origin
  // offset outward/down/back (lateral lever 0.17 m from midline).
  // LATERAL is asserted only as ~1.0x tracking of the animation's own
  // sway: the restudy's frontal lateral tracks were contaminated by
  // leg-crossing, so lateral surface travel is UNMEASURED and PROVISIONAL
  // pending a closer >= 60 fps back-view clip. No gain is invented.
  const SURF_L = new THREE.Vector3(-0.06, -0.03, -0.04);
  const SURF_R = new THREE.Vector3(0.06, -0.03, -0.04);
  const p95p5 = (a: number[]): number => {
    const s = [...a].sort((x, y) => x - y);
    const q = (p: number) => s[Math.min(s.length - 1, Math.max(0, Math.floor(p * s.length)))];
    return q(0.95) - q(0.05);
  };
  const wrap180 = (d: number) => { while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
  // Demeaned LSQ harmonic fits (no constant regressor: the ~1 m DC height
  // would otherwise leak into the coefficients).
  const fitAt = (ts: number[], ysIn: number[], w: number) => {
    const mean = ysIn.reduce((a, b) => a + b, 0) / ysIn.length;
    const ys = ysIn.map((y) => y - mean);
    let ss = 0; let cc = 0; let sc = 0; let ys2 = 0; let yc = 0;
    for (let i = 0; i < ts.length; i++) {
      const s = Math.sin(w * ts[i]); const c = Math.cos(w * ts[i]);
      ss += s * s; cc += c * c; sc += s * c; ys2 += ys[i] * s; yc += ys[i] * c;
    }
    const det = ss * cc - sc * sc;
    const a = (ys2 * cc - yc * sc) / det;
    const b = (yc * ss - ys2 * sc) / det;
    return { amp: Math.hypot(a, b), phaseDeg: Math.atan2(b, a) * 180 / Math.PI };
  };
  const fitTwoFreq = (ts: number[], ysIn: number[], w1: number, w2: number) => {
    const mean = ysIn.reduce((a, b) => a + b, 0) / ysIn.length;
    const ys = ysIn.map((y) => y - mean);
    const A = Array.from({ length: 4 }, () => new Array(4).fill(0));
    const v = new Array(4).fill(0);
    for (let i = 0; i < ts.length; i++) {
      const b = [Math.sin(w1 * ts[i]), Math.cos(w1 * ts[i]), Math.sin(w2 * ts[i]), Math.cos(w2 * ts[i])];
      for (let r2 = 0; r2 < 4; r2++) { for (let c2 = 0; c2 < 4; c2++) A[r2][c2] += b[r2] * b[c2]; v[r2] += ys[i] * b[r2]; }
    }
    for (let c = 0; c < 4; c++) {
      let piv = c;
      for (let r2 = c + 1; r2 < 4; r2++) if (Math.abs(A[r2][c]) > Math.abs(A[piv][c])) piv = r2;
      [A[c], A[piv]] = [A[piv], A[c]]; [v[c], v[piv]] = [v[piv], v[c]];
      for (let r2 = c + 1; r2 < 4; r2++) {
        const f = A[r2][c] / A[c][c];
        for (let k = c; k < 4; k++) A[r2][k] -= f * A[c][k];
        v[r2] -= f * v[c];
      }
    }
    const x = new Array(4).fill(0);
    for (let r2 = 3; r2 >= 0; r2--) {
      let s = v[r2];
      for (let k = r2 + 1; k < 4; k++) s -= A[r2][k] * x[k];
      x[r2] = s / A[r2][r2];
    }
    return { amp: Math.hypot(x[0], x[1]), phaseDeg: Math.atan2(x[1], x[0]) * 180 / Math.PI };
  };

  const surfRun = (profile: typeof STAR_PROFILE) => {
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
    sys.step(DT60);
    const restL = gluteL.position.clone();
    const restR = gluteR.position.clone();
    const w = new THREE.Vector3();
    const r = new THREE.Vector3();
    const F = 0.94; const DT = 1 / 60; const DUR = 14;
    const rows: { t: number; sL: THREE.Vector3; sR: THREE.Vector3; rL: THREE.Vector3; rR: THREE.Vector3 }[] = [];
    for (let i = 0; i <= DUR / DT; i++) {
      const t = i * DT;
      hips.position.x = 0.033 * Math.sin(2 * Math.PI * F * t);
      hips.position.y = 1 + 0.0195 * Math.sin(2 * Math.PI * 2 * F * t);
      hips.rotation.z = (5 * Math.PI / 180) * Math.sin(2 * Math.PI * F * t);
      hips.updateMatrixWorld(true);
      sys.step(DT);
      root.updateMatrixWorld(true);
      rows.push({
        t,
        sL: gluteL.localToWorld(w.copy(SURF_L)).clone(),
        sR: gluteR.localToWorld(w.copy(SURF_R)).clone(),
        rL: r.copy(restL).add(SURF_L).applyMatrix4(hips.matrixWorld).clone(),
        rR: r.copy(restR).add(SURF_R).applyMatrix4(hips.matrixWorld).clone(),
      });
    }
    const st = rows.filter((x) => x.t > 9);
    const ts = st.map((x) => x.t);
    const col = (k: 'sL' | 'sR' | 'rL' | 'rR', idx: 0 | 1) => st.map((x) => x[k].getComponent(idx));
    const wR = 2 * Math.PI * F;
    const diff = st.map((x) => x.sL.y - x.sR.y);
    const diffRig = st.map((x) => x.rL.y - x.rR.y);
    const fitDiff = fitAt(ts, diff, wR);
    const fitDiffRig = fitAt(ts, diffRig, wR);
    const lagMs = Math.abs(wrap180(fitDiff.phaseDeg - fitDiffRig.phaseDeg)) / 360 / F * 1000;
    const fitL = fitTwoFreq(ts, col('sL', 1), wR, 2 * wR);
    const fitR = fitTwoFreq(ts, col('sR', 1), wR, 2 * wR);
    // rest sag: fresh system, no drive
    const sys2 = new JiggleBoneSystem();
    const root2 = new THREE.Bone();
    const hips2 = new THREE.Bone(); hips2.position.set(0, 1, 0); root2.add(hips2);
    const g2 = new THREE.Bone(); g2.position.set(-0.11, 0.02, -0.09); hips2.add(g2);
    root2.updateMatrixWorld(true);
    sys2.addBone({ bone: g2, area: 'glutes', params: resolved.glutes });
    const restW = new THREE.Vector3();
    g2.getWorldPosition(restW);
    const restSurf = restW.clone().add(SURF_L);
    let sagSum = 0; let sagN = 0;
    const w2 = new THREE.Vector3();
    for (let i = 0; i <= 3 / DT; i++) {
      hips2.updateMatrixWorld(true);
      sys2.step(DT);
      root2.updateMatrixWorld(true);
      if (i * DT > 2) { sagSum += g2.localToWorld(w2.copy(SURF_L)).distanceTo(restSurf); sagN++; }
    }
    return {
      vertL: p95p5(col('sL', 1)), vertR: p95p5(col('sR', 1)),
      rigL: p95p5(col('rL', 1)), rigR: p95p5(col('rR', 1)),
      latL: p95p5(col('sL', 0)) / p95p5(col('rL', 0)),
      latR: p95p5(col('sR', 0)) / p95p5(col('rR', 0)),
      phaseDiffLR: Math.abs(wrap180(fitL.phaseDeg - fitR.phaseDeg)),
      lagMs,
      cadenceRatio: fitDiff.amp / (p95p5(diff) / 2),
      sag: sagSum / sagN,
    };
  };
  const DT60 = 1 / 60;
  for (const profile of [STAR_PROFILE, FEMALE_ROSTER_SCALE]) {
    const m = surfRun(profile);
    const id = profile.characterId;
    assert(m.vertL / 0.039 >= 1.3 && m.vertL / 0.039 <= 1.7,
      `${id}: restudy band — L cheek vertical in 1.3-1.7x pelvis bounce`, `ratio=${(m.vertL / 0.039).toFixed(3)}`);
    assert(m.vertR / 0.039 >= 1.3 && m.vertR / 0.039 <= 1.7,
      `${id}: restudy band — R cheek vertical in 1.3-1.7x pelvis bounce`, `ratio=${(m.vertR / 0.039).toFixed(3)}`);
    assert(m.vertL / m.rigL >= 0.92 && m.vertL / m.rigL <= 1.25,
      `${id}: surface keeps the animation's vertical travel (no iron-out)`, `ratio=${(m.vertL / m.rigL).toFixed(3)}`);
    assert(m.latL >= 0.85 && m.latL <= 1.25 && m.latR >= 0.85 && m.latR <= 1.25,
      `${id}: lateral tracks pelvis sway at ~1.0x (provisional, unmeasured)`, `L=${m.latL.toFixed(3)} R=${m.latR.toFixed(3)}`);
    assert(m.phaseDiffLR >= 130 && m.phaseDiffLR <= 180,
      `${id}: L/R roll component near anti-phase (restudy measured 152 deg)`, `${m.phaseDiffLR.toFixed(1)}`);
    assert(m.lagMs <= 35,
      `${id}: differential lag ~0 ms (restudy measured -13 ms)`, `${m.lagMs.toFixed(1)} ms`);
    assert(m.cadenceRatio >= 0.9,
      `${id}: differential motion is at the drive frequency (1:1 cadence)`, `${m.cadenceRatio.toFixed(3)}`);
    assert(m.sag <= 0.008,
      `${id}: no rest sag — surface sits on the body`, `${(m.sag * 100).toFixed(2)} cm`);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
