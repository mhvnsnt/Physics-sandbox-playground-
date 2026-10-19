# Star Jiggle Demo Fix — Worklog (2026-10-19)

## Problem
The delivered `star-jiggle-demo.mp4` (from PR #8) was defective: every frame showed
Star bent over at the waist with her upper torso/head region stretched into a
smeared mess of geometry. The Thor demo was clean, so the bug was Star-specific.

## Root causes found (verified empirically, not guessed)

### 1. Base rig built with wrong facing (star_rig.py)
`star_rig.py` assumed Star faces +Y (arms along X). Renders from +X/-X proved she
faces **+X** (front=+X, left=+Y, up=+Z). Result: every limb bone misplaced —
UpperArm bones pointed forward through the chest instead of out to the sides
(mesh arms span Y: -0.437..0.436; rig arms went along X), UpLeg bones sat at the
body midline (y=0) instead of under the actual legs (offset along Y).
Fix: rebuilt the rig as `star-rigged-fixed.blend` with front=+X, arms along Y.

### 2. Bone Heat produced ZERO weights (both rigs)
`parent_set(type='ARMATURE_AUTO')` created the 22 vertex groups but assigned
0.0 total weight across all 55,769 verts — on BOTH the old and new rig. Bone Heat
never worked on this mesh (only 37 non-manifold verts; scales fine — it just fails).
Fix: replaced with deterministic inverse-distance manual weighting (K=4 nearest
bone segments, power 2.5, normalized). Verified visually: clean smooth deformation.

### 3. Spring sim read POSE-evaluated head as rest position (the smearing bug)
`Spring.__init__` used `Vector(pbone.bone.head)`. `Bone.head` accessed via a pose
bone returns the **pose-evaluated** head, not the rest head. At Spring creation
time the hips/spine pose still held the frame-64 values left over from the
keyframe loops, so `rest_local` was computed from a displaced pose → garbage
rest positions → spring sim drove jiggle-bone heads 0.17–0.41 units off rest
(model is 0.98 tall) → weight-painted verts smeared.
Proof: `arm.data.bones['Jiggle_Breast.L'].head_local` = (0.1001, 0.0895, 0.2943)
but `arm.pose.bones['Jiggle_Breast.L'].bone.head` = (0.1000, -0.0584, -0.0900)
after frame_set(1); keyframed location fcurve @f1 = (-0.0678, 0.3682, -0.1725).
Fix: use `head_local` (true rest). Also: read parent matrices from the evaluated
depsgraph (`arm.evaluated_get(deps)`), and write location/quaternion/scale
directly (decomposed) instead of matrix_basis + keyframe_insert (which captured
stale decompositions).

## Verification (own eyes)
Rendered 64 frames (512x512, Cycles 4spp), viewed frames 1, 16, 26, 32, 48, 64:
Star stands upright in a clean A-pose in every frame — red latex suit, afro puffs,
arm bands, leg holster all intact. No torso smearing, no bent-over folding.
Encoded to `docs/demos/star-jiggle-demo.mp4` (64 frames, 24fps, H264).

## Files
- `docs/demos/star-jiggle-demo.mp4` — the fixed demo video (replaces the defective one)
- Local build scripts (not in repo): ~/workspace/jiggle-work/star_rig_fixed.py,
  star_full_fix.py, render_fixed.py; baked blend star-jiggle-baked-fixed.blend
