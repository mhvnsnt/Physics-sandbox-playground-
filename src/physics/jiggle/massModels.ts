/**
 * massModels — per-character mass-model anchoring for the jiggle system
 * (consumer wiring for the PP mass model, physics-playground-pwa PR #158;
 * spec: docs/build-a-bitch/biology-runtime/MASS-MODEL.md §consumer note).
 *
 * JiggleAreas.deriveParams works from a 62 kg de Leva REFERENCE body:
 * baseMassKg per area = de Leva segment mass x a soft-tissue fraction.
 * This module supplies the per-character anchor that derivation lacks:
 *
 *   baseMassKg(character, area) = soft_fraction(area) x segments_kg[segment]
 *
 * using the character's own mass-model segment masses, and the profile
 * fat input from her body_fat_fraction instead of a hand-set slider
 * default. The CURVE laws, AREA_COUPLINGS and GLUTE_STUDY_BAND are
 * unchanged — this module only feeds them per-character inputs. The
 * shipped profiles (STAR_PROFILE et al.) still resolve against the
 * reference table in JiggleAreas; anchored resolution is the separate
 * path in JiggleProfiles.resolveMassModelProfile.
 *
 * DATA: mass-models.json beside this file is a VENDORED, byte-identical
 * copy of the source of truth — mhvnsnt/physics-playground-pwa
 * docs/build-a-bitch/biology-runtime/mass-models.json (schema
 * mass-model-collection/v1, 46 mass-model/v1 records). This repo has no
 * cross-repo data channel, so the copy lives here. REGENERATION: re-run
 * derive_mass_models.py in physics-playground-pwa, then re-vendor the
 * file unchanged and note the sync in WORKLOG. Never hand-edit the JSON.
 *
 * VENDOR STATE: synced 2026-11-10 to PP PR #163 ("Measurement coverage
 * repair", merged 2026-11-10, merge commit e6ce93a0; collection
 * generated 2026-11-10), md5 ab600ed9bd58033f6e98de9d96afeb0b.
 * Supersedes the PR #158 vendoring (2026-11-09, md5 2c7ac07f…). PP
 * PR #163 re-measured 16 characters: UNMEASURED population fallbacks
 * dropped 27 -> 11 (DERIVED records 19 -> 35).
 *
 * HONESTY: a record's class travels with its numbers — e.g. Star's
 * record was the UNMEASURED population fallback at the PR #158
 * vendoring; PP PR #163 re-measured her sheet, so her record is now
 * DERIVED from that measurement (81.9 kg total) and her anchored
 * masses are labelled as such by anchoredBaseMassKg's detail string.
 * The 11 records still UNMEASURED keep the fallback label the same
 * way. Mammary is
 * the one area not derived from a segment: where the record carries
 * measured breast carriers (Adri only, today) their sum is the anchor;
 * where carriers are null the reference value stands and the source is
 * reported as 'reference-fallback' — no value is invented.
 */
import { JiggleAreaId, JiggleAreaDef, JIGGLE_AREAS } from './JiggleAreas';
import collection from './mass-models.json';

export interface MassModelSegment {
  fraction_of_total: number;
  mass_kg: number;
}

export interface MassModelCarrier {
  mass_kg: number;
  volume_L?: number;
  class: string;
  formula?: string;
  source?: string;
}

/** One mass-model/v1 record (subset the jiggle system consumes). */
export interface MassModelRecord {
  slug: string;
  name: string;
  schema: string;
  total_mass_kg: { value: number; class: string };
  body_fat_fraction: { value: number; class: string };
  segments_kg: Record<string, MassModelSegment>;
  segments_class?: string;
  tissue_carriers: {
    breast_L: MassModelCarrier | null;
    breast_R: MassModelCarrier | null;
    breast_note?: string;
  };
  gravity: { sag_factor: number; sag_class: string };
}

const COLLECTION = collection as unknown as {
  schema: string;
  characters: MassModelRecord[];
};

export const MASS_MODEL_COLLECTION_SCHEMA = COLLECTION.schema;

/** All vendored mass-model records (46 characters). */
export const MASS_MODEL_RECORDS: MassModelRecord[] = COLLECTION.characters;

/** Look up a record by slug or display name (case-insensitive). */
export function massModelRecord(slugOrName: string): MassModelRecord | undefined {
  const q = slugOrName.toLowerCase();
  return MASS_MODEL_RECORDS.find((r) => r.slug === q || r.name.toLowerCase() === q);
}

/**
 * Area -> mass-model segment mapping with the area's soft-tissue
 * fraction. The fractions are the ones JiggleAreas' derivations already
 * state (thighs 0.30 of both thigh segments, upper arms ~0.35, calves
 * ~0.25 — pinned here to the exact values that reproduce the shipped
 * reference baseMassKg from the de Leva-at-62 kg segments), and the
 * trunk-share fractions implied by the reference table for the
 * trunk-derived areas (hips 2.8 kg, glutes 3.0 kg, pectorals 1.2 kg,
 * belly 2.0 kg of the 26.39 kg de Leva trunk at 62 kg). Mammary is
 * carrier-anchored instead (see header).
 */
export const MASS_MODEL_AREA_MAP: Record<
  JiggleAreaId,
  { segments: string[]; softFraction: number } | { carriers: true }
> = {
  hips: { segments: ['trunk'], softFraction: 0.1061 },
  glutes: { segments: ['trunk'], softFraction: 0.1137 },
  thighs: { segments: ['thigh_L', 'thigh_R'], softFraction: 0.30 },
  pectorals: { segments: ['trunk'], softFraction: 0.0455 },
  mammary: { carriers: true },
  belly: { segments: ['trunk'], softFraction: 0.0758 },
  upperArms: { segments: ['upper_arm_L', 'upper_arm_R'], softFraction: 0.348 },
  calves: { segments: ['shank_L', 'shank_R'], softFraction: 0.2515 },
};

export type AnchoredMassSource =
  | 'mass-model-segments'
  | 'mass-model-carriers'
  | 'reference-fallback';

export interface AnchoredBaseMass {
  massKg: number;
  source: AnchoredMassSource;
  /** Human-readable provenance, incl. the record's honesty class. */
  detail: string;
}

/**
 * The anchored baseMassKg for one character + area:
 * soft_fraction x the record's segment masses (spec formula), or the
 * measured breast carriers for mammary. Falls back to the JiggleAreas
 * reference value — REPORTED as a fallback — only where the record
 * cannot anchor the area (null mammary carriers today).
 */
export function anchoredBaseMassKg(
  record: MassModelRecord,
  areaId: JiggleAreaId,
): AnchoredBaseMass {
  const map = MASS_MODEL_AREA_MAP[areaId];
  if ('carriers' in map) {
    const { breast_L, breast_R } = record.tissue_carriers;
    if (breast_L && breast_R) {
      return {
        massKg: breast_L.mass_kg + breast_R.mass_kg,
        source: 'mass-model-carriers',
        detail: `${record.name}: measured breast carriers ${breast_L.mass_kg} + ${breast_R.mass_kg} kg (${breast_L.class})`,
      };
    }
    return {
      massKg: JIGGLE_AREAS[areaId].baseMassKg,
      source: 'reference-fallback',
      detail: `${record.name}: breast carriers null in her mass-model record — reference baseMassKg kept, no value invented`,
    };
  }
  const segSum = map.segments.reduce(
    (acc, key) => acc + (record.segments_kg[key]?.mass_kg ?? 0),
    0,
  );
  return {
    massKg: map.softFraction * segSum,
    source: 'mass-model-segments',
    detail: `${record.name}: ${map.softFraction} x (${map.segments.join(' + ')}) = ${map.softFraction} x ${segSum.toFixed(4)} kg (segments class ${record.segments_class ?? 'n/a'})`,
  };
}

/** The area def with its baseMassKg replaced by the character anchor. */
export function anchoredAreaDef(
  record: MassModelRecord,
  areaId: JiggleAreaId,
): JiggleAreaDef {
  return { ...JIGGLE_AREAS[areaId], baseMassKg: anchoredBaseMassKg(record, areaId).massKg };
}

/** Anchored defs for all 8 areas of one character. */
export function anchoredAreaDefs(
  record: MassModelRecord,
): Record<JiggleAreaId, JiggleAreaDef> {
  const out = {} as Record<JiggleAreaId, JiggleAreaDef>;
  (Object.keys(JIGGLE_AREAS) as JiggleAreaId[]).forEach((id) => {
    out[id] = anchoredAreaDef(record, id);
  });
  return out;
}

/**
 * The profile fat input for a mass-model character: her record's
 * body_fat_fraction (spec: "fat from body_fat_fraction instead of a
 * hand-set slider default"). No per-character muscle measure exists
 * on file — the same omission the mass model's sag law states — so
 * anchored profiles take muscle as an explicit caller input
 * (default 0), never an invented per-character value.
 */
export function massModelFat(record: MassModelRecord): number {
  return record.body_fat_fraction.value;
}
