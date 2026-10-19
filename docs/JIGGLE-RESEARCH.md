# Jiggle / Soft-Body Physics Research — WWE 2K + Tekken implementations

Research date: 2026-10-19. Real sources only; speculation is flagged. No game's
internal fat→jiggle curve is public — curve design in JIGGLE-SYSTEM-SPEC.md is
our own engineering.

## WWE 2K findings

1. **WWE 2K's jiggle is hair/cloth-centric, with minimal body jiggle.** 2K marketed
   "better hair physics" and "a full cloth physics system" for attire starting in
   WWE 2K16 (GameSpot, Aug 2015; savingcontent.com). Female models are widely
   observed to have minimal/near-absent breast jiggle — the community critique is
   that models are "stiff like action figures" (tekingame.com on WWE 2K26).
2. **No public documentation of 2K's jiggle parameters exists.** The 2K19/2K22-era
   `.pac`/chunk modding ecosystem (smacktalks.org and modding forums) publishes
   model swaps, textures, movesets — never physics parameter names or values.
3. **WWE 2K26 (2026) added per-area body morphing** — Creation Suite can "separately
   morph chest, upper/lower arms, stomach, and more" (Operation Sports, Feb 2026,
   quoting 2K gameplay designer Cornell G). This is the useful 2K takeaway for
   per-area mass scaling design, but 2K announced no jiggle tie-in; soft-body
   physics remains a community wishlist item ("already present in EA's UFC").
4. **WWE 2K22 replaced body-type blending with four base body-type templates**
   (Steam community discussion of the Jinks/Pham interview), limiting continuous
   fat-mass control vs older titles.

**Bottom line:** WWE 2K is a weak jiggle reference. Take its per-region body
morphing (chest/arms/stomach split) as the morph-design precedent, not its physics.

## Tekken findings

1. **Tekken 5 introduced jiggle via a "jiggle parameter" the designer kept raising.**
   Harada confirmed on Twitter (2014, via EventHubs) that breast jiggle was
   officially "forbidden," but a model designer secretly rigged female bosoms to
   jiggle in Tekken 5 and "gradually upped the parameter for jiggle physics" every
   installment. Per-character variation exists (Harada was asked "which female
   character's jiggle parameter is the highest" — the question confirms per-character
   values).
2. **Tekken 8 doubled animation bones and auto-triggers auxiliary muscle bones.**
   Director Kohei Ikeda (PlayStation Blog, Aug 2023): "the bone structure required
   to move a playable character in Tekken 8 is more than double that of the previous
   game." Gamespot (Oct 2026): Tekken 8 (UE5) "implemented a system that automatically
   triggers auxiliary bones to drive realistic muscle bulging, twisting, and
   tightening based on character positioning and movement," plus dynamic muscle
   striations, bulging veins, sweat effects, and a dual-mesh anti-clipping system.
   This is the "muscular mass jiggle" reference: pose/movement-triggered muscle
   deformation, not free spring lag.
3. **Tekken 7 (UE4) jiggle rigging details are unpublished**; the pattern is standard
   spring bones (unverified from modding communities — flagged).

## Benchmark: Dead or Alive "Yawaraka (Softness) Engine"

DOA5: Last Round's Yawaraka Engine is the industry's dedicated secondary-physics
engine for soft tissue (Kotaku via Famitsu interview with producer Yosuke Hayashi):
built to advance "skin and breast physics," includes a **player-adjustable bounce
intensity setting**, and **is also applied to male characters' muscles** ("the
Yawaraka Engine is being used on the male characters to make their muscles look
more realistic"). This is the closest real-world proof of the design: jiggle scaled
per body area, applied to fat AND muscle, with user intensity control.

## Concrete parameter models (verified)

- **VRM Spring Bone (open standard):** `stiffness` (0–4, higher = less movement),
  `gravityPower` (0–2), `gravityDir`, `dragForce` (0–1), `hitRadius` (>0), plus
  sphere/capsule `colliderGroups`. Verlet integration with bone-length preservation.
  Our system uses these names.
- **Godot SkeletonModification2DJiggle:** `damping` = 0.75, `gravity` = (0,6),
  `mass` = 0.75 ("higher values lead to faster movements and more overshooting"),
  `stiffness` = 3.0.
- **Blender Wiggle 2:** per head/tail Mass, Stiffness, Stretch, Damping, Gravity,
  Wind + colliders.
- **Industry standard (Maya Learning Channel):** breasts anchored off the
  pectoral/clavicle with spring joints; typically 2 springs (distance from sternum,
  deviation from rest); damping controls settle time; tuning driven by "how much
  heft, how well-supported."

## How fat mass scales the parameters

No game publishes its curve. What the sources establish:
- Per-character/per-area variation is the norm.
- Physical intuition is consistent: **larger/heavier mass → lower stiffness +
  lower damping (more inertia, longer settle)**; firmer/muscular → higher stiffness
  + higher damping (faster snap-back). Godot's doc confirms mass drives overshoot.
- Tekken 8's muscular approach is NOT fat-style spring jiggle — it's auxiliary
  bones auto-triggered by pose/movement (a deformation system, not lag/overshoot).
  Design implication: muscle jiggle = stiffer, amplitude-limited, pose-tied; fat
  jiggle = classic spring lag, higher amplitude, lower damping.
- DOA exposes a global bounce-intensity slider — the proven user-control pattern.

## Sources

- EventHubs: Harada on Tekken jiggle history (2014)
- PlayStation Blog via EventHubs: Ikeda on Tekken 8 bone structure (Sep 2023)
- Gamespot: Tekken 8 muscle system / Yujiro Hanma (Oct 2026)
- Kotaku: DOA Yawaraka engine adjustable bounce + male muscles
- GameSpot / savingcontent.com: WWE 2K16 hair/cloth physics (Aug 2015)
- Operation Sports: WWE 2K26 per-area body morphing (Feb 2026)
- VRM spec (vrm.dev), Godot docs, Blender Wiggle 2 docs
- ResetEra: spring-bone implementation discussion (thigh vs breast difficulty)

## Jiggle Physics 2.0 — SOTA upgrades (2026-10-19)

Owner order: fix face targeting, upgrade spring tech vertically, widen coverage
horizontally, research adult-3D media specifically.

### Incident: face stretching (2026-10-19)
The Star demo's breast jiggle painted weights onto 5,021 face verts (up to 0.41
weight) because spherical jiggle areas with fixed radii bled past the neck plane
on a 0.4-unit model, and the breast bones traveled 0.145 units (36% of body
height). Owner correction: the FACE must never jiggle; the CHEST and ABS can and
should — fix the targeting and the weights, not the ambition.

### Pulled in (open source, MIT)
- **KawaiiPhysics** (pafuhana1213/KawaiiPhysics, MIT) — the industry-standard
  pseudo-physics bone system (SMT V, Scarlet Nexus, Blue Protocol, Stellar
  Blade, Wuthering Waves, P3 Reload). Ported algorithms: bone-length
  preservation, per-bone sphere/capsule colliders, XPBD bone-constraint
  (paired-bone cohesion), angular limits. See
  `third-party/kawaiiphysics/PORT-NOTES.md`.
- **VRM SpringBone** (pixiv/three-vrm, MIT) — reference verlet implementation;
  our core loop already mirrors it; 2.0 adds the collider pass it specifies.

### Adult-3D media techniques researched
- **Per-breast independent springs** (industry standard): one spring for
  sternum-distance, one for deviation-from-rest, plus damping for settle time.
  Both breasts move independently (two+ chest bones, not one).
- **Soft weight painting is mandatory** (KK/Koikatsu JigglePhysics wiki): jiggle
  weights need heavy blur / smooth cosine falloff — sharp weights give
  "pin-like jiggles". Jiggle centers go at the tissue centroid (breast/belly/
  butt centers), never at bone heads.
- **Colliders per breast** (VRM Physics Enhancer): stops tissue clipping the
  ribcage on heavy bounce.
- **Face exclusion law**: jiggle weights forbidden above the neck plane and on
  Head/Neck-bone verts — enforced in the bake script and validated by
  `validateJiggleTargeting()` in `JiggleTargeting.ts`.
- Breast anchoring: tissue anchors off the pectoral and loops to the shoulder,
  so clavicle motion pulls it back — jiggle bones parent to Spine2/Chest, not
  floating roots.

### Vertical upgrades (deeper quality)
- Collider pushout in the sim loop (sphere per breast, capsule per thigh).
- XPBD distance constraints between paired bones (breast L/R, glute L/R).
- Explicit per-bone angular limits (anti rubber-hose).
- Scale-aware amplitude: author in meters, scale by model height.
- Anatomical targeting: centers from mesh centroids, radii as torso fractions.

### Horizontal upgrades (wider coverage)
- 8 areas in `JiggleAreas.ts` (hips, glutes, thighs, pectorals, mammary, belly,
  upperArms, calves); roster rollout: Star -> Silvertongue -> Mariposa ->
  Awa Pop (same bake pipeline, per-model targeting).
- Related systems: hair/clothing secondary motion via the same spring core
  where it serves the adult-model quality bar.

## Sources (2.0)
- KawaiiPhysics GitHub + portal docs (pafuhana1213.github.io)
- three-vrm VRMSpringBoneJoint.ts (MIT)
- KK wiki: Setting_up_JigglePhysics (CanInBad/KK_wiki)
- VRM Physics Enhancer (meringue-rouge)
- 80.lv: Flesh Dynamics (paintable soft-tissue, volume preservation); Kawaii
  Physics in Live2D/Stellar Blade coverage

## Appendix B — Jiggle Physics 2.0 bake lessons (2026-10-19, Star demo)

Measured on the actual Star rig (star-rigged-fixed.blend, 55k verts):

1. **Face exclusion is a hard plane, not a small radius.** The v1 defect: breast
   jiggle spheres (r=0.16) painted weights onto 5,021 face verts (max 0.41).
   Fix: `FACE_EXCLUDE_Z` plane at the neck bone head; zero verts above the plane
   may carry jiggle weight (asserted in the bake script). Verified own-eyes:
   face pixel-identical across all 64 frames.
2. **Bones at true tissue centroids** (measured from mesh predicates, not bone
   offsets): breast L (0.052, 0.050, 0.223), belly (0.043, 0.008, 0.144).
   v1's Spine2.head + (0.10, ±0.09, 0.02) was 7cm too high.
3. **Broad + soft beats tight + strong.** Tight radii (0.085) with high center
   weights (1.0) produced rigid rubbery artifacts — the tissue followed the
   bone like a solid lump. Broad radii (0.10–0.12) with max weight 0.35–0.40
   gives soft natural deformation. The bone is a soft handle, not a rigid driver.
4. **Colliders must not fight the rest pose.** A chest collider whose radius
   contained the breast bone's rest position pushed the tissue every frame.
   Radius 0.045 (rest tip at 0.063) engages only on deep inward motion.
5. **This blend's data.bones are stale** (all heads read (0,0,0)). The bake sim
   captures rest matrices from POSE bones at a rest frame — never touches
   `*.bone.head` / `*.bone.matrix_local`. (Root-caused 2026-10-19 after a bake
   produced 13,266 verts displaced >0.05 at frame 1.)
