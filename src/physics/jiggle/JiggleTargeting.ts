/**
 * Jiggle targeting law (owner 2026-10-19) — the FACE NEVER JIGGLES.
 *
 * Root cause of the 2026-10-19 face-stretch incident: spherical jiggle areas
 * with fixed radii bled past the neck plane and painted jiggle weights onto
 * face/jaw verts (up to 0.41 weight on 5,021 face verts), and the breast bones
 * traveled 0.145 units on a 0.4-unit model. Two hard rules prevent recurrence:
 *
 * 1. NEVER_JIGGLE_BONES — bones whose verts must never receive jiggle weight.
 *    The chest and abs CAN and SHOULD jiggle (owner correction); the head,
 *    face, neck, and hair must not.
 * 2. Anatomical targeting — jiggle area centers belong at the CENTROID of the
 *    soft tissue (breast center, belly center, glute center), radii scale with
 *    model size, and weights use smooth (cosine) falloff with blur. Sharp,
 *    pin-like weights are banned (cf. KK JigglePhysics guidance).
 */
export const NEVER_JIGGLE_BONES: readonly string[] = [
  'Head', 'head',
  'Neck', 'neck',
  'Face', 'face',
  'Jaw', 'jaw',
  'Eye', 'eye',
  'Hair', 'hair',
];

/** True if a bone name is on the never-jiggle list (case-insensitive substring). */
export function isNeverJiggleBone(boneName: string): boolean {
  const lower = boneName.toLowerCase();
  return NEVER_JIGGLE_BONES.some((p) => lower.includes(p.toLowerCase()));
}

/**
 * Validate a jiggle weight map. `weights` maps vertex index -> { bone, weight }
 * for jiggle bones; `vertBone` maps vertex index -> primary (highest-weight)
 * body bone name; `vertHeight` maps vertex index -> height (same units as
 * `neckHeight`). Returns a list of violations (empty = clean).
 */
export function validateJiggleTargeting(
  jiggleWeights: Map<number, { bone: string; weight: number }[]>,
  vertPrimaryBone: Map<number, string>,
  vertHeight: Map<number, number>,
  neckHeight: number,
): string[] {
  const violations: string[] = [];
  let faceVerts = 0;
  let neckViolations = 0;
  for (const [vi, groups] of jiggleWeights) {
    for (const g of groups) {
      if (g.weight < 1e-6) continue;
      const h = vertHeight.get(vi);
      if (h !== undefined && h > neckHeight) {
        faceVerts++;
        if (neckViolations < 5) {
          violations.push(
            `vert ${vi} (h=${h.toFixed(3)} > neck ${neckHeight.toFixed(3)}) has jiggle weight ${g.weight.toFixed(3)} on ${g.bone}`,
          );
        }
        neckViolations++;
      }
      const primary = vertPrimaryBone.get(vi);
      if (primary && isNeverJiggleBone(primary)) {
        faceVerts++;
        if (neckViolations < 5) {
          violations.push(
            `vert ${vi} (primary bone ${primary}) has jiggle weight ${g.weight.toFixed(3)} on ${g.bone}`,
          );
        }
        neckViolations++;
      }
    }
  }
  if (faceVerts > 0) {
    violations.push(`${faceVerts} verts above the neck plane carry jiggle weight — FACE EXCLUSION VIOLATED`);
  }
  return violations;
}
