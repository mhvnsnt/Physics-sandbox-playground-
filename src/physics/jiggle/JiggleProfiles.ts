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

/**
 * Inter-area coupling rules, applied by resolveProfile AFTER per-area
 * derivation. A follower area's motion is slaved to its leader: its
 * amplitude clamp is held inside a ratio band of the leader's clamp.
 *
 * thighs -> glutes amplitude coupling is anchored to the glute-motion
 * study rec. 4 (docs/GLUTE-MOTION-STUDY-2026-11-08.md): thighs couple at
 * 60-70% of glute amplitude.
 *
 * PHASE LAG REMOVED (2026-11-09, glute-motion RESTUDY): the coupling
 * previously also delayed the thigh drive by 40 ms — a figure the old
 * study derived from a spring model, never measured. The restudy
 * (silhouette-tracked cheek surface, reel 2430215264052490) measured the
 * surface moving essentially IN PHASE with the pelvis (back-segment phase
 * -11 deg, lag ~ -13 ms; no resolvable tissue lag at 29.97 fps). Shipped
 * lags are therefore 0: no artificial delay is added anywhere. The
 * JiggleBoneSystem history-ring feature remains for explicit callers, but
 * resolveProfile no longer uses it. The hips area is the gait driver, not
 * a follower, and is deliberately not coupled.
 */
export interface AreaCoupling {
  follower: JiggleAreaId;
  leader: JiggleAreaId;
  /** Follower amplitude clamp must stay within [ratioMin, ratioMax] x leader's. */
  ratioMin: number;
  ratioMax: number;
  /** When adjustment is needed, the follower is set to ratioTarget x leader. */
  ratioTarget: number;
  /** Drive delay of the follower behind the leader, seconds. */
  lagSec: number;
}

export const AREA_COUPLINGS: AreaCoupling[] = [
  {
    follower: 'thighs', leader: 'glutes',
    ratioMin: 0.60, ratioMax: 0.70, ratioTarget: 0.65,
    lagSec: 0, // restudy 2026-11-09: surface measured in phase (~ -13 ms); no artificial lag
  },
];

/** Resolve a full profile to per-area spring params (ready for JiggleBoneSystem). */
export function resolveProfile(
  profile: JiggleCharacterProfile,
): Record<JiggleAreaId, ResolvedJiggleParams> {
  const out = {} as Record<JiggleAreaId, ResolvedJiggleParams>;
  (Object.keys(JIGGLE_AREAS) as JiggleAreaId[]).forEach((id) => {
    const def: JiggleAreaDef = JIGGLE_AREAS[id];
    out[id] = deriveParams(def, profile.areas[id], profile.intensity);
  });
  for (const c of AREA_COUPLINGS) {
    const follower = out[c.follower];
    const leaderAmp = out[c.leader].amplitude;
    const ratio = follower.amplitude / leaderAmp;
    if (ratio < c.ratioMin || ratio > c.ratioMax) {
      follower.amplitude = c.ratioTarget * leaderAmp;
    }
    follower.phaseLagSec = c.lagSec;
  }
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
