/**
 * JiggleProfiles — per-character jiggle profiles for the Western Heart roster.
 *
 * Two profile families (owner's order):
 *  - 'female'   : the female roster scale — jiggle driven by per-area FAT mass.
 *  - 'male-fat' : the male fat roster scale — belly/pecs/arms carry the mass.
 *
 * Each area takes { fat, muscle } in 0..1. Muscular masses ALSO jiggle
 * (owner's order): muscle raises stiffness/damping and tightens amplitude —
 * the Tekken 8 auxiliary-muscle-bone behavior — rather than disabling jiggle.
 *
 * intensity: DOA Yawaraka-style global bounce-intensity slider (0..2).
 */
import { JiggleAreaId, JiggleAreaDef, JIGGLE_AREAS, deriveParams, ResolvedJiggleParams, AreaMass } from './JiggleAreas';

export type JiggleFamily = 'female' | 'male-fat';

export interface JiggleCharacterProfile {
  characterId: string;
  displayName: string;
  family: JiggleFamily;
  /** Global bounce intensity (DOA Yawaraka precedent). 1 = authored default. */
  intensity: number;
  areas: Record<JiggleAreaId, AreaMass>;
}

const area = (fat: number, muscle: number): AreaMass => ({ fat, muscle });

/** STAR — Christie-equivalent capoeira dancer. Owner: "REAL jiggly hips, glutes, thighs". */
export const STAR_PROFILE: JiggleCharacterProfile = {
  characterId: 'star',
  displayName: 'Star',
  family: 'female',
  intensity: 1.25,
  areas: {
    hips: area(0.85, 0.30),
    glutes: area(0.95, 0.35),
    thighs: area(0.85, 0.50),
    pectorals: area(0.20, 0.40),
    mammary: area(0.80, 0.10),
    belly: area(0.30, 0.40),
    upperArms: area(0.40, 0.50),
    calves: area(0.40, 0.60),
  },
};

/** Generic female-roster scale — the default curve every female fighter starts from. */
export const FEMALE_ROSTER_SCALE: JiggleCharacterProfile = {
  characterId: 'female-default',
  displayName: 'Female Roster Default',
  family: 'female',
  intensity: 1.0,
  areas: {
    hips: area(0.60, 0.30),
    glutes: area(0.65, 0.30),
    thighs: area(0.55, 0.45),
    pectorals: area(0.15, 0.35),
    mammary: area(0.60, 0.10),
    belly: area(0.30, 0.35),
    upperArms: area(0.35, 0.40),
    calves: area(0.30, 0.55),
  },
};

/** Generic male-fat-roster scale — belly/pecs/arms carry the mass (sumo/heavyweight). */
export const MALE_FAT_ROSTER_SCALE: JiggleCharacterProfile = {
  characterId: 'male-fat-default',
  displayName: 'Male Fat Roster Default',
  family: 'male-fat',
  intensity: 1.0,
  areas: {
    hips: area(0.70, 0.40),
    glutes: area(0.70, 0.50),
    thighs: area(0.80, 0.80),
    pectorals: area(0.70, 0.60),
    mammary: area(0.50, 0.50),
    belly: area(1.00, 0.30),
    upperArms: area(0.70, 0.70),
    calves: area(0.60, 0.80),
  },
};

/** Resolve a full profile to per-area spring params (ready for JiggleBoneSystem). */
export function resolveProfile(
  profile: JiggleCharacterProfile,
): Record<JiggleAreaId, ResolvedJiggleParams> {
  const out = {} as Record<JiggleAreaId, ResolvedJiggleParams>;
  (Object.keys(JIGGLE_AREAS) as JiggleAreaId[]).forEach((id) => {
    const def: JiggleAreaDef = JIGGLE_AREAS[id];
    out[id] = deriveParams(def, profile.areas[id], profile.intensity);
  });
  return out;
}

/** All shipped profiles. */
export const JIGGLE_PROFILES: JiggleCharacterProfile[] = [
  STAR_PROFILE,
  FEMALE_ROSTER_SCALE,
  MALE_FAT_ROSTER_SCALE,
];

export function getProfile(characterId: string): JiggleCharacterProfile | undefined {
  return JIGGLE_PROFILES.find((p) => p.characterId === characterId);
}
