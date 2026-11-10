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
  AREA_COUPLINGS, resolveMassModelProfile,
} from './JiggleProfiles';
import {
  MASS_MODEL_RECORDS, massModelRecord, anchoredBaseMassKg, anchoredAreaDef,
} from './massModels';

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
    assert(r.thighs.phaseLagSec >= 0.03 && r.thighs.phaseLagSec <= 0.05,
      `${profile.characterId}: thigh phase lag in the 30-50 ms band`, `${r.thighs.phaseLagSec}`);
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
    const restL = L.position.clone();
    const restR = R.position.clone();
    const w = new THREE.Vector3();
    const r = new THREE.Vector3();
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
        r.copy(restL).applyMatrix4(parent.matrixWorld);
        const oL = w.y - r.y;
        R.getWorldPosition(w);
        r.copy(restR).applyMatrix4(parent.matrixWorld);
        const oR = w.y - r.y;
        minL = Math.min(minL, oL); maxL = Math.max(maxL, oL);
        const d = oL - oR;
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

console.log('== mass-model anchoring (PP PR #158 consumer wiring) ==');
{
  // The vendored collection loads and the roster characters this repo
  // shares with PP are present (Star is this repo's own profile).
  assert(MASS_MODEL_RECORDS.length === 46, 'mass model: 46 records vendored',
    `${MASS_MODEL_RECORDS.length}`);
  const star = massModelRecord('star');
  const adri = massModelRecord('adri');
  const megami = massModelRecord('megami');
  assert(!!star && !!adri && !!megami, 'mass model: star/adri/megami records found');

  // Spec formula: baseMassKg = soft_fraction x segments_kg (thighs 0.30).
  const starThighs = anchoredBaseMassKg(star!, 'thighs');
  const expectThighs = 0.30 * (star!.segments_kg.thigh_L.mass_kg + star!.segments_kg.thigh_R.mass_kg);
  assert(starThighs.source === 'mass-model-segments',
    'anchoring: thighs sourced from segments', starThighs.source);
  assert(Math.abs(starThighs.massKg - expectThighs) < 1e-9,
    'anchoring: Star thighs = 0.30 x (thigh_L + thigh_R)', `${starThighs.massKg} vs ${expectThighs}`);
  // Anchoring is REAL: Star's record total (81.9 kg, PP PR #163) is not
  // the 62 kg reference, so her anchored thighs differ from the
  // reference 5.5.
  assert(Math.abs(starThighs.massKg - JIGGLE_AREAS.thighs.baseMassKg) > 0.5,
    'anchoring: Star anchored thighs move off the 62 kg reference',
    `${starThighs.massKg} vs ${JIGGLE_AREAS.thighs.baseMassKg}`);
  // Continuity: her segments are de Leva x her record total (81.9 kg
  // since the PP PR #163 re-measurement; at the PR #158 vendoring they
  // were de Leva x the 73.63 kg UNMEASURED fallback), so the anchored
  // value is the reference scaled by 81.9/62 (within the reference's
  // rounding).
  assert(Math.abs(starThighs.massKg - JIGGLE_AREAS.thighs.baseMassKg * (81.9 / 62)) < 0.02,
    'anchoring: Star thighs ~= reference x 81.9/62 (de Leva continuity)',
    `${starThighs.massKg}`);
  // Her record's class is DERIVED (re-measured sheet, PP PR #163) —
  // the detail must say so and must not claim the old UNMEASURED
  // fallback.
  assert(starThighs.detail.includes('DERIVED') && !starThighs.detail.includes('UNMEASURED'),
    'anchoring: Star provenance carries her DERIVED class', starThighs.detail);
  assert(star!.total_mass_kg.class === 'DERIVED' && Math.abs(star!.total_mass_kg.value - 81.9) < 1e-9,
    'mass model: Star record is the PP PR #163 DERIVED 81.9 kg record',
    `${star!.total_mass_kg.value} ${star!.total_mass_kg.class}`);

  // PP PR #163 upgraded 16 records from the UNMEASURED fallback to
  // DERIVED: collection-wide, DERIVED records are now 35 of 46 and
  // UNMEASURED fallbacks 11 (PR #158 vendoring: 19 / 27).
  const classCount = (cls: string) =>
    MASS_MODEL_RECORDS.filter((r) => r.total_mass_kg.class === cls).length;
  assert(classCount('DERIVED') === 35 && classCount('UNMEASURED') === 11,
    'mass model: PP PR #163 class counts (35 DERIVED / 11 UNMEASURED)',
    `${classCount('DERIVED')} / ${classCount('UNMEASURED')}`);
  // Spot-check two more of the upgraded 16 end-to-end through the
  // anchor: Nightwolf (67.57 kg) and Sha (103.0 kg) both resolve from
  // their own segments and carry the DERIVED class in the detail.
  for (const [slug, total] of [['nightwolf', 67.57], ['sha', 103.0]] as const) {
    const rec = massModelRecord(slug)!;
    const anchored = anchoredBaseMassKg(rec, 'thighs');
    assert(rec.total_mass_kg.class === 'DERIVED' && Math.abs(rec.total_mass_kg.value - total) < 1e-9
      && anchored.source === 'mass-model-segments'
      && Math.abs(anchored.massKg - JIGGLE_AREAS.thighs.baseMassKg * (total / 62)) < 0.02
      && anchored.detail.includes('DERIVED') && !anchored.detail.includes('UNMEASURED'),
      `anchoring: ${rec.name} upgraded record anchors at her DERIVED ${total} kg`,
      `${anchored.massKg} ${anchored.detail}`);
  }

  // Mammary anchors to MEASURED carriers where the record has them.
  const adriMammary = anchoredBaseMassKg(adri!, 'mammary');
  assert(adriMammary.source === 'mass-model-carriers',
    'anchoring: Adri mammary sourced from carriers', adriMammary.source);
  assert(Math.abs(adriMammary.massKg - (2.6 + 2.35)) < 1e-9,
    'anchoring: Adri mammary = breast_L + breast_R carriers', `${adriMammary.massKg}`);
  // ...and reports the reference fallback, flagged, where carriers are null.
  const megMammary = anchoredBaseMassKg(megami!, 'mammary');
  assert(megMammary.source === 'reference-fallback'
    && Math.abs(megMammary.massKg - JIGGLE_AREAS.mammary.baseMassKg) < 1e-12,
    'anchoring: Megami mammary (carriers null) = flagged reference fallback',
    `${megMammary.source} ${megMammary.massKg}`);

  // Anchored defs carry the anchored mass and nothing else changes.
  const def = anchoredAreaDef(adri!, 'thighs');
  assert(Math.abs(def.baseMassKg - 0.30 * (adri!.segments_kg.thigh_L.mass_kg + adri!.segments_kg.thigh_R.mass_kg)) < 1e-9
    && def.baseStiffness === JIGGLE_AREAS.thighs.baseStiffness,
    'anchoring: anchoredAreaDef swaps baseMassKg only');

  // End-to-end: an anchored resolution runs through the unchanged CURVE
  // laws + couplings (thigh/glute coupling + lag still applied).
  const resolved = resolveMassModelProfile(star!);
  assert(resolved.thighs.phaseLagSec >= 0.03 && resolved.thighs.phaseLagSec <= 0.05,
    'anchoring: Star anchored resolution keeps thigh coupling lag',
    `${resolved.thighs.phaseLagSec}`);
  const ratio = resolved.thighs.amplitude / resolved.glutes.amplitude;
  assert(ratio >= 0.60 && ratio <= 0.70,
    'anchoring: Star anchored thigh/glute amplitude coupling holds', `${ratio}`);
  assert(Number.isFinite(resolved.glutes.mass) && resolved.glutes.mass > 0,
    'anchoring: Star anchored glute mass resolves', `${resolved.glutes.mass}`);

  // The shipped STAR operating point is untouched by the anchored path:
  // the glute-study band assertions above ran on resolveProfile output.
  const shipped = resolveProfile(STAR_PROFILE);
  assert(shipped.glutes.gravity >= GLUTE_STUDY_BAND.gravity[0]
    && shipped.glutes.gravity <= GLUTE_STUDY_BAND.gravity[1],
    'anchoring: STAR_PROFILE glute gravity still in the measured band',
    `${shipped.glutes.gravity}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
