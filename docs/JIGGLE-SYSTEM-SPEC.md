# Western Heart Jiggle System — Specification

## Overview

Spring-bone secondary motion for soft tissue. Each jiggle bone is a damped
spring simulated with verlet integration in world space (`JiggleBoneSystem.ts`).
Body motion excites the system — fast parent movement produces lag and overshoot.
Gravity adds natural sag. A rigid-link constraint preserves bone length; an
angular amplitude clamp keeps the swing inside the authored envelope.

Parameter names follow the VRM Spring Bone open standard.

## Per-area parameters

| Area | Base stiffness | Base damping | Base amplitude (m) | Base gravity | Base mass (kg) | Bone patterns |
|---|---|---|---|---|---|---|
| hips | 3.0 | 0.45 | 0.040 | 0.8 | 2.8 | Hips, Pelvis |
| glutes | 2.6 | 0.40 | 0.050 | 1.0 | 3.0 | Glute, Butt, Hips |
| thighs | 3.2 | 0.50 | 0.035 | 0.9 | 5.5 | UpLeg, Thigh |
| pectorals | 3.4 | 0.55 | 0.030 | 0.9 | 1.2 | Chest, Spine2, Pec |
| mammary | 2.2 | 0.35 | 0.060 | 1.0 | 0.7 | Breast, Bust, Chest |
| belly | 2.0 | 0.35 | 0.050 | 1.0 | 2.0 | Spine1, Belly, Stomach |
| upperArms | 3.6 | 0.60 | 0.025 | 0.8 | 1.1 | UpperArm, Shoulder |
| calves | 4.0 | 0.65 | 0.020 | 0.7 | 1.5 | Leg, Calf, Shin |

Bases are defined at fatMass=0.5, muscleMass=0, intensity=1. Base mass is
the area's jiggle-participating soft-tissue mass on the de Leva 1996
reference woman (62 kg), both sides where paired — DERIVED from segment
masses (mammary anchored to measured per-breast mass 100-700 g); see
`JiggleAreas.ts` per-area notes. Glutes additionally carry MEASURED
amplitude envelope floors (fat>=0.85: >=0.11 m; fat>=0.60: >=0.095 m) and
a 0.28 damping floor, from the glute-motion study (below).

## Fat/muscle mass curves (`deriveParams`)

Each area takes `{ fat: 0..1, muscle: 0..1 }`:

```
stiffness = base * (1 - 0.55*fat) * (1 + 0.90*muscle)
damping   = base * (1 - 0.30*fat) * (1 + 0.60*muscle)   [floored per area]
amplitude = base * (1 + 1.50*fat) * (1 - 0.45*muscle) * intensity
            [then per-area envelope floors, then coupling — see below]
gravity   = base * (1 + 0.45*fat + 0.15*muscle)
mass      = baseMassKg * (0.6 + 0.8*fat + 0.5*muscle)
frequency = sqrt(stiffness / mass) / 2π   (UI display, Hz)
```

All coefficients are named constants (`CURVE` in `JiggleAreas.ts`) so the
per-character mass-model pass can re-derive them from measurement sheets.

- **Fat** softens the spring and opens the amplitude → bigger, slower,
  longer-lasting jiggle (the WWE/Tekken "fat mass drives jiggle" behavior).
- **Muscle** stiffens and tightens → smaller, snappier jiggle that still moves
  (the Tekken 8 auxiliary-muscle behavior; muscle never zeroes jiggle).
- **Gravity** scales with TOTAL added mass (fat + muscle) under one law for
  all areas — a heavier part sags and lags more under the same gravity.
  (Changed 2026-11-08: muscle previously added no sag.)
- **Mass** is real kg per area (table above); at the base point
  (fat 0.5, muscle 0) the multiplier is exactly 1.
- **Intensity** is the DOA Yawaraka-style global bounce slider (0..2).

No game's internal curve is public; these curves are our own engineering, built
on the physical intuition confirmed across VRM/Godot/Wiggle-2/DOA, and audited
2026-11-08 against a MEASURED gait study (`docs/GLUTE-MOTION-STUDY-2026-11-08.md`,
including its application addendum): the study validated the Star glute
operating point inside its measured band (stiffness 1.3-1.8, damping
0.30-0.38, amplitude >= 0.11 m, gravity 1.3-1.5 — enforced by tests via
`GLUTE_STUDY_BAND`) and raised the female-default glute amplitude clamp
from 0.085 m to 0.095 m.

## Coupling and phase lag

`AREA_COUPLINGS` (`JiggleProfiles.ts`), applied by `resolveProfile`:
thighs follow glutes — thigh amplitude clamp is held at 60-70% of the
glute clamp. Amplitude band is study-MEASURED.

Phase lag was REMOVED 2026-11-09: the coupling previously delayed the
thigh drive by 40 ms, a figure the 2026-11-08 study derived from a spring
model (labelled DERIVED there, never measured). The 2026-11-09 glute
RESTUDY tracked the cheek surface directly (silhouette, reel
2430215264052490) and measured it essentially in phase with the pelvis
(back-segment phase -11 deg, lag ~ -13 ms). Shipped couplings therefore
carry `phaseLagSec = 0` — no artificial lag anywhere. The
`JiggleBoneSystem` history-ring delay remains as an engine feature for
explicit callers; `resolveProfile` does not use it. Hips are the gait
driver and are not coupled.

## Roster scale table

### Female family (`female-default`)

| Area | fat | muscle |
|---|---|---|
| hips | 0.60 | 0.30 |
| glutes | 0.65 | 0.30 |
| thighs | 0.55 | 0.45 |
| pectorals | 0.15 | 0.35 |
| mammary | 0.60 | 0.10 |
| belly | 0.30 | 0.35 |
| upperArms | 0.35 | 0.40 |
| calves | 0.30 | 0.55 |

### Star (`star`, intensity 1.25) — owner's "REAL jiggly" spec

| Area | fat | muscle |
|---|---|---|
| hips | 0.85 | 0.30 |
| glutes | 0.95 | 0.35 |
| thighs | 0.85 | 0.50 |
| pectorals | 0.20 | 0.40 |
| mammary | 0.80 | 0.10 |
| belly | 0.30 | 0.40 |
| upperArms | 0.40 | 0.50 |
| calves | 0.40 | 0.60 |

Resolved (Star): glutes amplitude 0.128 m @ 0.10 Hz · mammary 0.158 m @ 0.19 Hz ·
thighs 0.077 m @ 0.09 Hz — big, slow, long-settling, as ordered. (Frequencies
dropped in the 2026-11-08 audit because mass is now real kg instead of the
old unitless 0.5+fat; amplitudes are unchanged.)

### Male-fat family (`male-fat-default`) — belly/pecs/arms carry the mass

| Area | fat | muscle |
|---|---|---|
| hips | 0.70 | 0.40 |
| glutes | 0.70 | 0.50 |
| thighs | 0.80 | 0.80 |
| pectorals | 0.70 | 0.60 |
| mammary | 0.50 | 0.50 |
| belly | 1.00 | 0.30 |
| upperArms | 0.70 | 0.70 |
| calves | 0.60 | 0.80 |

## Simulation details

- Verlet integration in world space, 2 substeps/frame, dt clamped at 1/20 s.
- Stiffness applied as frame-rate-independent lerp: `t = 1 - exp(-k*h)`.
- Damping as VRM-style dragForce on the verlet velocity.
- Rigid-link bone-length preservation every substep.
- Angular amplitude clamp (chord distance from rest ≤ amplitude).
- NaN guard resets failed bones to rest — a bad sim never corrupts the skeleton.
- `impulse(dir, strength)` for impact kicks; `reset()` on teleports/pose snaps.

## Creation Suite UI

`JiggleSliders.tsx` — phone-first per-area Fat/Muscle sliders + global bounce
intensity, with live frequency readouts. Tap-to-adjust (no drag-and-drop).
Plugs into the Creation Suite UI rebuild's menus/sub-menus.

## Tests

`src/physics/jiggle/jiggle.test.ts` (run: `npx tsx src/physics/jiggle/jiggle.test.ts`):
curve monotonicity, impulse stability (no NaN, amplitude-bounded, settles),
fat-mass monotonicity, motion-excites-system, profile ordering, bone binding,
plus the 2026-11-08 study sections: measured glute band + floors, mass &
gravity laws, thigh-glute coupling, phase-lag behavior, and the pelvis-roll
differential test (study rec. 6). 71 assertions passing.
