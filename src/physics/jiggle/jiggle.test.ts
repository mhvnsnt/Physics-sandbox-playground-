/**
 * Jiggle system tests — run with: npx tsx src/physics/jiggle/jiggle.test.ts
 * Plain asserts, no framework (matches repo's node-script test style).
 */
import * as THREE from 'three';
import { JiggleBoneSystem } from './JiggleBoneSystem';
import {
  JIGGLE_AREAS, JiggleAreaId, deriveParams, areaForBone,
} from './JiggleAreas';
import {
  STAR_PROFILE, FEMALE_ROSTER_SCALE, MALE_FAT_ROSTER_SCALE, resolveProfile,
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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
