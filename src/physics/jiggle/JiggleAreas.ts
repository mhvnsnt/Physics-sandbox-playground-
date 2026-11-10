/**
 * JiggleAreas — per-body-area jiggle definitions for the Western Heart jiggle system.
 *
 * Design (from JIGGLE-RESEARCH.md):
 * - Parameter names follow the VRM Spring Bone open standard (stiffness, dragForce,
 *   gravityPower) so the system stays compatible with VRM tooling.
 * - Two independent mass inputs per area: FAT mass and MUSCLE mass (0..1 each).
 *   Fat  -> softer spring, less damping, larger amplitude, longer settle
 *           (the WWE/Tekken "jiggle driven by fat mass" behavior).
 *   Muscle -> stiffer spring, more damping, smaller amplitude, snappier settle
 *           (the Tekken 8 "auxiliary muscle bone" behavior: muscular masses DO
 *           jiggle, but tighter and pose-driven).
 * - No game's internal fat->jiggle curve is public; the curves below are our own
 *   engineering, tuned to the physical intuition confirmed across implementations.
 *
 * 2026-11-08 — GLUTE-MOTION-STUDY application (docs/GLUTE-MOTION-STUDY-2026-11-08.md):
 * the fat/muscle derivation was audited against a MEASURED gait study and the
 * biomechanics literature, and generalized to all 8 areas under one set of laws:
 *  - MASS: every area carries a real base mass (kg, both sides where paired),
 *    derived from de Leva 1996 segment masses for the 62 kg reference woman
 *    times a stated soft-tissue fraction (DERIVED — see AREA baseMassKg notes).
 *    Fat and muscle both add mass on top of the reference fraction.
 *  - GRAVITY: the sag multiplier scales with TOTAL added mass (fat dominant,
 *    muscle contributing) under one law for all areas — a heavier part sags
 *    and lags more under the same 9.81 m/s^2. Coefficients are set so the
 *    study's MEASURED Star-glute operating point stays inside its measured
 *    band (gravity 1.3-1.5).
 *  - AMPLITUDE: scales with fat mass (unchanged curve); the glutes area also
 *    carries MEASURED envelope floors from the study (see amplitudeFloors).
 *  - COUPLING: follower areas phase-lag their leader (JiggleProfiles
 *    AREA_COUPLINGS) — thighs trail glutes by 30-50 ms (study rec. 4; the lag
 *    figure is spring-model-derived in the study, labelled as such there).
 * Every coefficient below is a NAMED constant so the per-character mass-model
 * pass can re-derive them from measurement-sheet data without hunting through
 * formulas.
 *
 * 2026-11-09 — MASS-MODEL ANCHORING LANDED (massModels.ts, consumer wiring
 * for the PP mass model, PR #158): per-character baseMassKg now derives as
 * soft_fraction(area) x the character's mass-model segment masses, with the
 * profile fat input from her body_fat_fraction — see
 * JiggleProfiles.resolveMassModelProfile. The reference table below and the
 * shipped profiles are unchanged; anchoring is a parallel per-character path.
 */

export type JiggleAreaId =
  | 'hips'
  | 'glutes'
  | 'thighs'
  | 'pectorals'
  | 'mammary'
  | 'belly'
  | 'upperArms'
  | 'calves';

export interface JiggleAreaDef {
  id: JiggleAreaId;
  label: string;
  /** Mixamo-style bone name fragments used to auto-bind jiggle bones. */
  bonePatterns: string[];
  /** Base params at fatMass=0.5, muscleMass=0, intensity=1. */
  baseStiffness: number; // spring k (higher = less movement), VRM-style
  baseDamping: number; // dragForce 0..1 (higher = settles faster)
  baseAmplitude: number; // max displacement clamp, meters
  baseGravity: number; // gravity influence multiplier (sag)
  /**
   * Jiggle-participating soft-tissue mass (kg) of this area on the reference
   * body (de Leva 1996 female, 62 kg), both sides where the area is paired.
   * DERIVED: de Leva segment mass x the soft fraction noted per area in
   * JIGGLE_AREAS. Per-character values: massModels.anchoredAreaDef replaces
   * this reference number with soft_fraction x the character's mass-model
   * segment masses (PP PR #158 records, vendored at mass-models.json).
   */
  baseMassKg: number;
  /**
   * Amplitude envelope floors: [fatAtLeast, floorMeters] pairs, checked
   * highest-fat first. The derived amplitude clamp never drops below the
   * floor for its fat band. MEASURED for glutes (glute-motion study,
   * docs/GLUTE-MOTION-STUDY-2026-11-08.md rec. 1-2); unset for other areas.
   */
  amplitudeFloors?: ReadonlyArray<readonly [number, number]>;
  /**
   * Hard lower bound on derived damping. MEASURED for glutes: below 0.28 a
   * glute chain rings past one full step at gait cadence and reads as liquid,
   * not tissue (glute-motion study rec. 5).
   */
  dampingFloor?: number;
}

/** Resolved per-area spring parameters after mass scaling. */
export interface ResolvedJiggleParams {
  stiffness: number;
  damping: number;
  amplitude: number;
  gravity: number;
  mass: number;
  /** Derived natural frequency in Hz, for UI display. f = sqrt(k/m) / 2PI */
  frequencyHz: number;
  /**
   * Seconds the tissue drive (animated rest position) is delayed before the
   * spring chases it — the phase lag of a coupled follower area behind its
   * leader (see AREA_COUPLINGS in JiggleProfiles). 0 = no lag. Consumed by
   * JiggleBoneSystem; set by resolveProfile, never by deriveParams.
   */
  phaseLagSec: number;
}

/**
 * MEASURED operating band for high-fat glutes, from the glute-motion study
 * (docs/GLUTE-MOTION-STUDY-2026-11-08.md): a glute spring chain driven at
 * walking cadence (0.94 Hz sway) must land inside this envelope at fat >=
 * GLUTE_STUDY_BAND.fatMin. The study's STAR_PROFILE glutes already derive
 * inside it (stiffness 1.633, damping 0.346, amplitude 0.128 m, gravity
 * 1.475 under the pre-2026-11-08 gravity law; 1.48 under the current law) —
 * the band is enforced by jiggle.test.ts so curve edits cannot drift out.
 */
export const GLUTE_STUDY_BAND = {
  fatMin: 0.85,
  stiffness: [1.3, 1.8] as const,
  damping: [0.30, 0.38] as const,
  dampingFloor: 0.28,
  amplitudeMin: 0.11,
  gravity: [1.3, 1.5] as const,
};

export const JIGGLE_AREAS: Record<JiggleAreaId, JiggleAreaDef> = {
  hips: {
    id: 'hips', label: 'Hips',
    bonePatterns: ['Hips', 'hips', 'Pelvis', 'pelvis'],
    baseStiffness: 3.0, baseDamping: 0.45, baseAmplitude: 0.04, baseGravity: 0.8,
    // DERIVED: pelvic soft tissue over both hip joints, from the de Leva
    // trunk mass (42.57% of 62 kg) — the pelvis share of trunk soft tissue.
    baseMassKg: 2.8,
  },
  glutes: {
    id: 'glutes', label: 'Glutes',
    bonePatterns: ['Glute', 'glute', 'Butt', 'butt', 'Hips'],
    baseStiffness: 2.6, baseDamping: 0.40, baseAmplitude: 0.05, baseGravity: 1.0,
    // DERIVED: both gluteal soft masses. No published gluteal mass/spring
    // data exists (biomechanics research 2026-11-09) — extrapolation from
    // trunk/pelvis segment mass, kept inside the report's envelope.
    baseMassKg: 3.0,
    // MEASURED envelope floors (glute-motion study rec. 1-2): high-fat band
    // (fat >= 0.85) amplitude >= 0.11 m; roster-default band (fat >= 0.60)
    // amplitude >= 0.095 m (raised from the 0.085 m the old curve derived).
    amplitudeFloors: [[0.85, 0.11], [0.60, 0.095]],
    // MEASURED floor (study rec. 5): below this the chain rings liquid.
    dampingFloor: GLUTE_STUDY_BAND.dampingFloor,
  },
  thighs: {
    id: 'thighs', label: 'Thighs',
    bonePatterns: ['UpLeg', 'upLeg', 'UpperLeg', 'Thigh', 'thigh'],
    baseStiffness: 3.2, baseDamping: 0.50, baseAmplitude: 0.035, baseGravity: 0.9,
    // DERIVED: de Leva thigh segment 14.78% of 62 kg = 9.16 kg/side, soft
    // (wobbling) fraction ~0.30 -> ~2.75 kg/side, both sides.
    baseMassKg: 5.5,
  },
  pectorals: {
    id: 'pectorals', label: 'Pectorals',
    bonePatterns: ['Chest', 'chest', 'Spine2', 'spine2', 'Pec', 'pec'],
    baseStiffness: 3.4, baseDamping: 0.55, baseAmplitude: 0.03, baseGravity: 0.9,
    // DERIVED: soft tissue over both pectoral muscles (trunk share).
    baseMassKg: 1.2,
  },
  mammary: {
    id: 'mammary', label: 'Mammary',
    bonePatterns: ['Breast', 'breast', 'Bust', 'bust', 'Chest', 'Spine2'],
    baseStiffness: 2.2, baseDamping: 0.35, baseAmplitude: 0.06, baseGravity: 1.0,
    // RESEARCH-anchored: measured per-breast mass is 100-700 g by cup size
    // (Haake & Scurr 2010); reference 350 g/breast, both sides.
    baseMassKg: 0.7,
  },
  belly: {
    id: 'belly', label: 'Belly',
    bonePatterns: ['Spine1', 'spine1', 'Spine', 'Belly', 'belly', 'Stomach'],
    baseStiffness: 2.0, baseDamping: 0.35, baseAmplitude: 0.05, baseGravity: 1.0,
    // DERIVED: abdominal soft tissue from the de Leva trunk mass. No
    // published abdominal spring data exists — extrapolation, labelled.
    baseMassKg: 2.0,
  },
  upperArms: {
    id: 'upperArms', label: 'Upper Arms',
    bonePatterns: ['UpperArm', 'upperArm', 'Shoulder'],
    baseStiffness: 3.6, baseDamping: 0.60, baseAmplitude: 0.025, baseGravity: 0.8,
    // DERIVED: de Leva upper-arm segment 2.55% of 62 kg = 1.58 kg/side,
    // soft fraction ~0.35 -> ~0.55 kg/side, both sides.
    baseMassKg: 1.1,
  },
  calves: {
    id: 'calves', label: 'Calves',
    bonePatterns: ['Leg', 'Calf', 'calf', 'Shin', 'shin'],
    baseStiffness: 4.0, baseDamping: 0.65, baseAmplitude: 0.02, baseGravity: 0.7,
    // DERIVED: de Leva shank segment 4.81% of 62 kg = 2.98 kg/side, soft
    // fraction ~0.25 -> ~0.75 kg/side, both sides.
    baseMassKg: 1.5,
  },
};

export const JIGGLE_AREA_IDS = Object.keys(JIGGLE_AREAS) as JiggleAreaId[];

export interface AreaMass {
  /** 0..1 — soft tissue mass in this area. Drives amplitude up, stiffness/damping down. */
  fat: number;
  /** 0..1 — muscle mass in this area. Drives stiffness/damping up, amplitude down. */
  muscle: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Derivation curve coefficients — ALL named constants (no magic numbers in
 * the formulas) so the per-character mass-model pass can re-derive them from
 * measurement-sheet data. Signs encode the laws:
 *  - fat softens the spring and opens the amplitude (bigger, slower, longer jiggle)
 *  - muscle stiffens the spring and tightens the amplitude (snappier, Tekken-8 style)
 */
export const CURVE = {
  /** stiffness multiplier lost at fat = 1. */
  STIFFNESS_FAT_SOFTENING: 0.55,
  /** stiffness multiplier gained at muscle = 1. */
  STIFFNESS_MUSCLE_GAIN: 0.9,
  /** damping multiplier lost at fat = 1. */
  DAMPING_FAT_REDUCTION: 0.3,
  /** damping multiplier gained at muscle = 1. */
  DAMPING_MUSCLE_GAIN: 0.6,
  /** amplitude multiplier gained at fat = 1 (amplitude scales with fat mass). */
  AMPLITUDE_FAT_GAIN: 1.5,
  /** amplitude multiplier lost at muscle = 1. */
  AMPLITUDE_MUSCLE_CUT: 0.45,
  /**
   * gravity (sag) multiplier gained at fat = 1 / muscle = 1. One law for all
   * areas: sag scales with TOTAL added mass. GRAVITY_MUSCLE_GAIN was added
   * 2026-11-08 (previously muscle added no sag); coefficients keep the
   * study's MEASURED Star-glute point at gravity 1.48, inside its 1.3-1.5
   * measured band.
   */
  GRAVITY_FAT_GAIN: 0.45,
  GRAVITY_MUSCLE_GAIN: 0.15,
  /**
   * Mass law: massKg = baseMassKg * (MASS_REFERENCE_FRACTION + MASS_FAT_GAIN*fat
   * + MASS_MUSCLE_GAIN*muscle). The reference fraction + fat gain make the
   * multiplier exactly 1.0 at the base definition point (fat 0.5, muscle 0),
   * so baseMassKg is the area's mass at its authored base.
   */
  MASS_REFERENCE_FRACTION: 0.6,
  MASS_FAT_GAIN: 0.8,
  MASS_MUSCLE_GAIN: 0.5,
} as const;

/**
 * Derive spring parameters from per-area fat/muscle mass.
 * Curves are our own engineering (no game's internal curve is public),
 * audited 2026-11-08 against the measured glute-motion study — see the
 * file header and docs/GLUTE-MOTION-STUDY-2026-11-08.md for which outputs
 * are MEASURED-anchored and which remain DERIVED.
 */
export function deriveParams(
  def: JiggleAreaDef,
  mass: AreaMass,
  intensity = 1,
): ResolvedJiggleParams {
  const fat = clamp01(mass.fat);
  const muscle = clamp01(mass.muscle);
  const stiffness = def.baseStiffness
    * (1 - CURVE.STIFFNESS_FAT_SOFTENING * fat)
    * (1 + CURVE.STIFFNESS_MUSCLE_GAIN * muscle);
  let damping = def.baseDamping
    * (1 - CURVE.DAMPING_FAT_REDUCTION * fat)
    * (1 + CURVE.DAMPING_MUSCLE_GAIN * muscle);
  if (def.dampingFloor !== undefined) {
    damping = Math.max(damping, def.dampingFloor);
  }
  let amplitude = def.baseAmplitude
    * (1 + CURVE.AMPLITUDE_FAT_GAIN * fat)
    * (1 - CURVE.AMPLITUDE_MUSCLE_CUT * muscle)
    * intensity;
  if (def.amplitudeFloors) {
    for (const [fatAtLeast, floor] of def.amplitudeFloors) {
      if (fat >= fatAtLeast) { amplitude = Math.max(amplitude, floor); break; }
    }
  }
  const gravity = def.baseGravity
    * (1 + CURVE.GRAVITY_FAT_GAIN * fat + CURVE.GRAVITY_MUSCLE_GAIN * muscle);
  // heavier area = more inertia = lower freq, more overshoot, weaker impulse response
  const massKg = def.baseMassKg
    * (CURVE.MASS_REFERENCE_FRACTION + CURVE.MASS_FAT_GAIN * fat + CURVE.MASS_MUSCLE_GAIN * muscle);
  const frequencyHz = Math.sqrt(Math.max(0.01, stiffness) / massKg) / (2 * Math.PI);
  return { stiffness, damping, amplitude, gravity, mass: massKg, frequencyHz, phaseLagSec: 0 };
}

/** Find the best jiggle area for a bone name (first pattern match wins). */
export function areaForBone(boneName: string): JiggleAreaId | null {
  const lower = boneName.toLowerCase();
  for (const id of JIGGLE_AREA_IDS) {
    for (const pat of JIGGLE_AREAS[id].bonePatterns) {
      if (lower.includes(pat.toLowerCase())) return id;
    }
  }
  return null;
}
