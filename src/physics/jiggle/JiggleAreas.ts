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
}

export const JIGGLE_AREAS: Record<JiggleAreaId, JiggleAreaDef> = {
  hips: {
    id: 'hips', label: 'Hips',
    bonePatterns: ['Hips', 'hips', 'Pelvis', 'pelvis'],
    baseStiffness: 3.0, baseDamping: 0.45, baseAmplitude: 0.04, baseGravity: 0.8,
  },
  glutes: {
    id: 'glutes', label: 'Glutes',
    bonePatterns: ['Glute', 'glute', 'Butt', 'butt', 'Hips'],
    baseStiffness: 2.6, baseDamping: 0.40, baseAmplitude: 0.05, baseGravity: 1.0,
  },
  thighs: {
    id: 'thighs', label: 'Thighs',
    bonePatterns: ['UpLeg', 'upLeg', 'UpperLeg', 'Thigh', 'thigh'],
    baseStiffness: 3.2, baseDamping: 0.50, baseAmplitude: 0.035, baseGravity: 0.9,
  },
  pectorals: {
    id: 'pectorals', label: 'Pectorals',
    bonePatterns: ['Chest', 'chest', 'Spine2', 'spine2', 'Pec', 'pec'],
    baseStiffness: 3.4, baseDamping: 0.55, baseAmplitude: 0.03, baseGravity: 0.9,
  },
  mammary: {
    id: 'mammary', label: 'Mammary',
    bonePatterns: ['Breast', 'breast', 'Bust', 'bust', 'Chest', 'Spine2'],
    baseStiffness: 2.2, baseDamping: 0.35, baseAmplitude: 0.06, baseGravity: 1.0,
  },
  belly: {
    id: 'belly', label: 'Belly',
    bonePatterns: ['Spine1', 'spine1', 'Spine', 'Belly', 'belly', 'Stomach'],
    baseStiffness: 2.0, baseDamping: 0.35, baseAmplitude: 0.05, baseGravity: 1.0,
  },
  upperArms: {
    id: 'upperArms', label: 'Upper Arms',
    bonePatterns: ['UpperArm', 'upperArm', 'Shoulder'],
    baseStiffness: 3.6, baseDamping: 0.60, baseAmplitude: 0.025, baseGravity: 0.8,
  },
  calves: {
    id: 'calves', label: 'Calves',
    bonePatterns: ['Leg', 'Calf', 'calf', 'Shin', 'shin'],
    baseStiffness: 4.0, baseDamping: 0.65, baseAmplitude: 0.02, baseGravity: 0.7,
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
 * Derive spring parameters from per-area fat/muscle mass.
 * Curves are our own engineering (no game's internal curve is public):
 *  - fat softens the spring and opens the amplitude (bigger, slower, longer jiggle)
 *  - muscle stiffens the spring and tightens the amplitude (snappier, Tekken-8 style)
 */
export function deriveParams(
  def: JiggleAreaDef,
  mass: AreaMass,
  intensity = 1,
): ResolvedJiggleParams {
  const fat = clamp01(mass.fat);
  const muscle = clamp01(mass.muscle);
  const stiffness = def.baseStiffness * (1 - 0.55 * fat) * (1 + 0.9 * muscle);
  const damping = def.baseDamping * (1 - 0.3 * fat) * (1 + 0.6 * muscle);
  const amplitude = def.baseAmplitude * (1 + 1.5 * fat) * (1 - 0.45 * muscle) * intensity;
  const gravity = def.baseGravity * (1 + 0.5 * fat);
  const massKg = 0.5 + fat; // heavier area = more inertia = lower freq, more overshoot
  const frequencyHz = Math.sqrt(Math.max(0.01, stiffness) / massKg) / (2 * Math.PI);
  return { stiffness, damping, amplitude, gravity, mass: massKg, frequencyHz };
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
