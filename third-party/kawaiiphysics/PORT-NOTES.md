# KawaiiPhysics — Port Notes (Jiggle Physics 2.0)

Source: https://github.com/pafuhana1213/KawaiiPhysics
License: MIT (Copyright (c) 2019-2026 pafuhana1213) — full text in `KawaiiPhysics-LICENSE-MIT.txt`.
Used in: Shin Megami Tensei V, Scarlet Nexus, Blue Protocol, FFVII: The First Soldier,
Trials of Mana, Stellar Blade, Wuthering Waves, Persona 3 Reload.

KawaiiPhysics is an Unreal Engine plugin (C++); our game is TypeScript/Three.js and
our demo pipeline is Blender/Python, so a direct dependency is impossible. Instead we
ported the ALGORITHMS, which is what the MIT license permits. This document records
exactly what was taken and where it landed.

## What we ported

### 1. Bone-length preservation (core loop)
KawaiiPhysics maintains bone length every step so tissue never stretches like rubber —
this is the direct fix for the "face stretching" class of artifacts.
- Landed in: `src/physics/jiggle/JiggleBoneSystem.ts` (already present from the VRM
  SpringBone port; kept and hardened with the NaN guard).
- Blender bake: `star_jiggle_bake_v2.py` Spring.step() — `pos = parent_pos + dir * bone_len`.

### 2. Sphere / capsule colliders per simulated bone
KawaiiPhysics evaluates collision per bone against sphere and capsule volumes and
pushes the simulated tip out.
- Landed in: `src/physics/jiggle/JiggleColliders.ts`
  (`SphereCollider`, `CapsuleCollider`, VRM-style `hitRadius` semantics).
- Adult-3D usage: one sphere collider per breast (centered inside the chest) stops
  breast tissue clipping through the ribcage on heavy bounce; a thigh capsule keeps
  thigh tissue off the opposite leg.
- Blender bake: chest sphere collider in the spring loop.

### 3. Bone Constraint — XPBD distance constraint between simulated bones
KawaiiPhysics v1.14+ (stabilized v1.19): keeps the distance between two specified
bones constant so adjacent chains (their use case: skirts) don't spread, cross, or
separate. Our use case: breast L/R and glute L/R stay cohesive — independent lag and
overshoot, but no unnatural separation or interpenetration.
- Landed in: `src/physics/jiggle/JiggleConstraints.ts` (`DistanceConstraint`).

### 4. Angular limits ("Limits")
KawaiiPhysics clamps how far a bone may rotate from rest. Our v1 system had a
chord-based amplitude envelope; 2.0 adds an explicit max-angle clamp which kills
stretch artifacts more directly.
- Landed in: `src/physics/jiggle/JiggleConstraints.ts` (`clampAngle`).

### 5. Damping / stiffness / gravity parameter model
VRM SpringBone open-standard names (stiffness, dragForce, gravityPower, hitRadius)
kept throughout, so our params stay compatible with VRM tooling.

## What we did NOT take
- Unreal-specific code (AnimGraph nodes, physics asset integration, editor UI).
- The wind/ground-provider/external-force plugin API (not needed for our use case).

## Adult-3D technique notes (research, 2026-10-19)
- **Per-breast independent springs** (industry standard, cf. Koikatsu/KK JigglePhysics):
  one spring controls sternum distance, one controls deviation from rest, plus damping
  for settle time. Our system does this: each breast is its own simulated bone with
  its own stiffness/damping/amplitude.
- **Weight painting must be soft**: KK wiki guidance — jiggle weights need heavy blur /
  smooth falloff or you get "sharp, pin-like jiggles". Our Blender bake uses cosine
  falloff + blur passes + a hard anatomical exclusion (see below).
- **Anatomical targeting**: jiggle centers belong at the centroid of the soft tissue
  (breast center, belly center, glute center) — never at bone heads. Our v2 bake
  computes centers from the mesh and scales radii by model size.
- **Face exclusion law**: jiggle weights are FORBIDDEN above the neck plane and on any
  vert primarily weighted to Head/Neck bones. Enforced in the bake script and
  documented in `JiggleAreas.ts` (`NEVER_JIGGLE_BONES`).
