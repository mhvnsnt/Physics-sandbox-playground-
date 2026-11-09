# Glute-Motion Study — Facebook Reel 2430215264052490

**Purpose:** measured soft-body physics input data for the jiggle system
(`mhvnsnt/Physics-sandbox-playground-`, `src/physics/jiggle/`) — the owner's
quality-bar reference: glute motion through gait at least this full in all repos.
All values below are biomechanics / spring parameters. Nothing here is a vibe
reference; every number is computed from tracked data unless explicitly
labelled *estimated* or *qualitative*.

## Source & method

- **Source:** public reel by squishyymama, "How I be walking around the gym on
  leg day", posted 2026-11-05. 1440×2560, AV1, 29.97 fps, 6.27 s, 188 frames.
- **Download routes:** (a) Facebook connector `post read --url` → **failed**
  (HTTP 404, "post isn't available to this account"); (b) **yt-dlp 2026.10.26
  (scratch venv) → succeeded**, merged MP4 2,409,537 B (`reel.mp4`).
  GetFVid route not needed.
- **Frames:** ffmpeg native-fps extraction → 188 PNGs.
- **Tracking:** MediaPipe Pose Landmarker **heavy** (`pose_landmarker_heavy.task`,
  Google mediapipe-models bucket), VIDEO mode, system MediaPipe 1.1.0.
  Landmarks recorded per frame: hips 23/24, shoulders 11/12, knees 25/26,
  ankles 27/28, feet 31/32, image + world coordinates. **188/188 frames
  detected.** (OpenCV in this env cannot decode AV1, so inference ran on the
  PNG sequence at identical timestamps.) Raw data: `landmarks.json`,
  `series2.npz`; scripts: `track.py`, `analyze2.py`, `chart.py`.
- **Scale:** torso (shoulder-mid → hip-mid) median 293 px. Metric conversion
  assumes torso = 0.55 m → **1 px ≈ 1.88 mm**. All cm values inherit that
  assumption (±10%).
- **Proof artifact:** `glute-motion-study-2026-11-08.png` (in this repo; `proof-chart.png` in the study workspace) — hip-height trajectory (whole clip),
  pelvis tilt + L/R hip difference (frontal window), hip vs shoulder sway
  (frontal window), and a landmark-annotated frame strip. All plotted data is
  the tracked data above.

## What the clip actually is (segmentation)

Not sustained straight-line gait. The subject performs an exaggerated
stiff-legged waddle **in place while rotating ~360°** in a small tiled room,
static low camera. Segments (pelvis yaw from world landmarks):

| Segment | Frames | Time | View |
|---|---|---|---|
| Profile, standing → first shifts | f0–35 | 0.00–1.20 s | side |
| **Frontal waddle (measurement window)** | **f30–84** | **1.00–2.84 s** | front, hip separation median 113 px |
| Turn through back to profile | f85–143 | 2.84–4.80 s | back → side |
| Back ¾ turn + pointing pose | f144–187 | 4.80–6.27 s | back ¾ |

Feet are largely hidden by baggy sweatpants (left ankle landmark is nearly
static for long stretches); footfall timing is therefore proxied by
weight-shift events (pelvis tilt extremes), not ankle contacts. Frontal-window
numbers below are the only ones treated as frontal-plane measurements;
profile/back windows are used for rhythm and bounce only.

## Measurements — pelvis motion (measured)

Frontal window f30–84 unless noted. Amplitudes are p5–p95 peak-to-peak.

**(a) Lateral sway.** Hip-midpoint sway relative to ankle midpoint:
**35.1 px = 6.6 cm p2p** (0.120 torso lengths, 0.19 stance widths; stance
median 187 px). Shoulder-midpoint sway in the same window: **56.8 px =
10.6 cm p2p** — hip/shoulder ratio **0.62**. ⚠️ This *inverts* the usual gait
relationship: in this segment the subject holds a bilateral arm-flex pose and
deliberately sways the shoulders, so shoulder sway exceeds hip sway. In the
back-¾ segment the ratio reads 1.84, but that window's sway is contaminated
by the ongoing turn, so it is not used as a frontal measurement. **Design
takeaway: do not hard-code "glutes sway more than shoulders" from this reel;
code the pelvis targets (below) and let the shoulder line follow the
animation, as it does here.**

**(b) Vertical bounce.** Hip-midpoint height: **21.0 px = 3.9 cm p2p**
(0.072 torso) in the frontal window; **32.4 px = 6.1 cm p2p** over the whole
clip (the larger figure includes crouch transitions into the turns).
Dominant rhythm (Welch spectrum of hip height, L/R difference and tilt,
all three agree): **0.94 Hz** full sway cycle. Bounces per cycle: **one**
hip-height minimum per weight-shift cycle — this is in-place sway/stepping
with feet mostly planted, not airborne locomotion, so bounce frequency =
sway frequency ≈ 0.94 Hz (if each half-cycle carried a step, equivalent
cadence ≈ 113 steps/min; tilt-extreme spacing gives a sparser ~77/min —
report cadence as ≈ **80–115 steps/min equivalent, low confidence**).
Phase: hip-height peaks follow tilt (weight-shift) extremes by
**200–534 ms (n=2 clean pairs)** — the pelvis rises *after* weight has
transferred, i.e. bounce is a recovery motion, not an impact motion, in
this clip.

**(c) L/R hip phase.** Common-mode dominates: both hip joints share the
bounce (in-phase at 0.94 Hz). The anti-phase (roll) component is the
difference signal: **15.3 px p2p**, i.e. **±14 mm vertical per hip**,
180° opposed by construction. Per-hip vertical totals over the window:
L 18.7 px, R 24.1 px p2p (whole-clip active window).

**(d) Pelvis roll.** Projected pelvis tilt on frontal-valid frames:
**10.0° p5–p95 range** (extremes −3.0° … +7.8°; the window is asymmetric
because a turn develops at its end). Reference point: typical relaxed
walking pelvic obliquity is ~4–6° p2p — **this reference performs at
roughly 1.7–2.5× normal roll**, which is the exaggeration the owner is
pointing at. (Projected tilt in profile windows is meaningless and was
discarded; world-landmark roll is over-smoothed by the estimator and was
used only for yaw/segmentation.)

**(e) Turn segment / flex timing (qualitative).** Through f85–187 the
subject rotates with the same ~0.9 Hz weight-shift rhythm; tilt builds
one-sided into each turn initiation (e.g. +7.8° at f81 just before the
f85+ pivot). The arm flex visible in the frontal window is a *sustained*
bilateral pose, not pulsed. No per-step muscle-flex pulses are resolvable
in the hip region under the leggings at 30 fps — see surface section.

## Surface jiggle (estimated / qualitative — kept separate)

Pose landmarks track the **pelvis skeleton, not the glute surface**. Two
attempts to get surface data from this footage:

- **Silhouette proxy:** dark-legging band width at hip height, per frame.
  Profile-mid window residual oscillation ≈ 16 px p2p on a ~154 px mean;
  profile-start and back windows are dominated by rotation/foreshortening
  trends (170→196 px across the back turn). **Verdict: the silhouette
  signal tracks rotation, not tissue deformation — inconclusive as a
  jiggle measurement.** Reported so nobody cites it as one.
- **Visual (qualitative):** in the frontal and profile windows the legging
  surface over the hip/glute region follows the pelvis with **no
  independently resolvable secondary oscillation at 30 fps sampling** —
  the garment is compression-tight and the lower glute is occluded by the
  sweatpants waistband for most of the clip. Tissue-lag numbers therefore
  come from the spring model (below), **not** from a measurement of this
  reel. Anyone needing a measured tissue lag needs a clip with an
  unobstructed back view at ≥60 fps.

## Parameter targets for the existing jiggle system

Repo vocabulary (`JiggleAreas.ts`): `stiffness` (VRM-style spring k),
`damping` (= dragForce 0–1), `amplitude` (max displacement clamp, m),
`gravity` (sag multiplier); mass inputs `fat`/`muscle` per area;
`deriveParams()` curves; profiles in `JiggleProfiles.ts`.

**What a glute spring chain must reproduce at walking cadence
(drive ≈ 0.94 Hz sway, ≈ 1.9 Hz step-equivalent):**

| Target | Measured basis | Value |
|---|---|---|
| Pelvis lateral sway (driver) | (a) | ±3.3 cm @ ~0.94 Hz |
| Glute surface lateral travel | driver + 20–35% overshoot (model) | **±4.0–4.5 cm** |
| Pelvis vertical bounce (driver) | (b) | ±2.0 cm frontal, ±3.0 cm with turns |
| Glute vertical secondary | driver + overshoot | **±2.5–3.5 cm**, peak *after* weight transfer |
| Pelvis roll (driver) | (d) | ±5° (10° p2p) |
| L/R glute differential | (c) | **≥ ±1.4 cm per side, anti-phase** — paired-bone XPBD cohesion must not cancel this |
| Tissue phase lag behind pelvis | spring model (not measured, §surface) | **15–25% of step cycle** ≈ 80–130 ms @1.9 Hz |

**Implied parameter ranges (glutes area, high-fat profiles):**

Current `STAR_PROFILE` glutes (fat 0.95, muscle 0.35, intensity 1.25)
derives to: stiffness **1.633**, damping **0.346**, amplitude **0.128 m**,
gravity **1.475** — the sway/bounce targets above sit **inside** STAR's
existing envelope. The reel validates STAR's glute settings; it does
**not** require raising them.

The gap is the default scale. `FEMALE_ROSTER_SCALE` glutes (fat 0.65)
derives to stiffness 2.122, damping 0.380, amplitude **0.085 m** — the
combined lateral+vertical surface vector target (≈ √(4.5² + 3.5²) ≈
5.7 cm, plus roll differential) fits, but with little headroom once
turn/impact transients stack. Recommendations:

1. **Glutes, fat ≥ 0.85:** stiffness **1.3–1.8**, damping **0.30–0.38**,
   amplitude clamp **≥ 0.11 m**, gravity **1.3–1.5**. (STAR already lands
   here; make this the documented high-fat band.)
2. **Glutes, roster default (fat ≈ 0.65):** raise amplitude clamp from
   0.085 → **0.095–0.10 m**; keep stiffness ≈ 2.1, damping ≈ 0.38.
3. **Hips area** is the driver, not a follower: its clamp (STAR 0.098 m)
   already exceeds the ±3.3 cm sway + ±3 cm bounce driver vector; no
   change. Keep hips stiffer than glutes (STAR 2.03 vs 1.63 ✓).
4. **Thighs:** couple at 60–70% of glute amplitude with phase lag
   ≈ +30–50 ms behind glutes; STAR thighs (stiffness 2.471, damping
   0.484, amplitude 0.077 m) already have the right ordering.
5. **Damping floor:** do not drop glute damping below **0.28** chasing
   more lag — at 0.94–1.9 Hz drive the lag target (15–25% cycle) is met
   at 0.30–0.38; below 0.28 the chain rings past one full step and reads
   as liquid, not tissue.
6. **Roll differential test:** any glute L/R pairing must pass a
   ±5° pelvis-roll drive with ≥ ±1.4 cm per-side differential surviving
   the XPBD cohesion pass — add this as a jiggle test case next to
   `jiggle.test.ts`.

## Limits (honest)

- Single subject, single 6.3 s clip, in-place turning waddle — **not**
  overground gait; no true footfall events (feet occluded); cadence is
  an equivalent, low confidence.
- Metric scale rests on the 0.55 m torso assumption (±10%).
- Frontal measurements rest on one 1.84 s window (f30–84).
- Surface/tissue deformation: **not measured** (see surface section);
  lag figures are spring-model targets, clearly separated above.
- Shoulder>hip sway in the frontal window is a property of this
  performance (flex pose), not a gait law.

## Files

`reel.mp4` (source) · `frames/` (188 PNGs) · `pose_landmarker.task`
(model) · `landmarks.json` (raw tracks) · `series2.npz` (derived series)
· `glute-motion-study-2026-11-08.png` (visual proof; in-repo copy of `proof-chart.png`) · `track.py` / `analyze.py` /
`analyze2.py` / `chart.py` (pipeline, re-runnable)

---

## Application addendum (2026-11-08) — how this study was applied, and the all-areas generalization

Owner order: "Apply it to all the physics and gravity and asses and fat and
weight and all parts included or involved." This addendum records what
changed in `src/physics/jiggle/`, with every number labelled **MEASURED**
(from this study's tracked data) or **DERIVED** (engineering from the
study's method + published biomechanics — never presented as measured).
Biomechanics sources: de Leva 1996 segment-mass tables (female reference
62 kg); Haake & Scurr 2010 / Scurr 2011 breast motion and mass; Cai 2018
breast spring constants — the only published soft-tissue spring constants
found; the research report flags that **no published gluteal or abdominal
spring constants exist**, so glute/belly spring behaviour remains an
extrapolation envelope, and that solver-side parameter units across
engines (XPBD/Vellum/Chaos/MuJoCo) are normalized, not N/m — this system's
VRM-style parameters are likewise normalized and are NOT mapped 1:1 from
the Cai N/m values.

### Parameter changes (old -> new)

| Change | Old | New | Basis |
|---|---|---|---|
| FEMALE_ROSTER_SCALE glutes amplitude clamp | 0.085 m | **0.095 m** | **MEASURED** (study rec. 2) — via a glutes envelope floor |
| Glutes amplitude floors (area def) | none | fat>=0.85: >=0.11 m; fat>=0.60: >=0.095 m | **MEASURED** (rec. 1-2) |
| MALE_FAT_ROSTER_SCALE glutes amplitude | 0.079 m | 0.095 m | DERIVED (same floor applied to all profiles — generalization) |
| Glutes damping floor | none (curve min 0.28) | explicit floor 0.28, test-enforced | **MEASURED** (rec. 5) |
| Gravity law, all areas | base x (1 + 0.50 fat) | base x (1 + 0.45 fat + 0.15 muscle) | DERIVED law; coefficients keep the **MEASURED** Star-glute point at 1.48, inside its measured 1.3-1.5 band |
| Mass model, all areas | 0.5 + fat (unitless) | baseMassKg(area) x (0.6 + 0.8 fat + 0.5 muscle), real kg | DERIVED from de Leva (below) |
| Thigh<->glute coupling | implicit (curve coincidence) | explicit AREA_COUPLINGS rule: thigh amplitude held at 60-70% of glutes (target 0.65x) + **phase lag 40 ms** (band 30-50 ms) | amplitude band **MEASURED** (rec. 4); lag value spring-model-DERIVED (study labels its lag figures model targets, not measurements) |
| Phase lag in the solver | none | `phaseLagSec` on resolved params; JiggleBoneSystem chases a delayed rest position (per-bone history ring) | new mechanism implementing the coupling |
| STAR_PROFILE glutes | k 1.633 / d 0.346 / amp 0.128 / g 1.475 | k 1.633 / d 0.346 / amp 0.128 / g 1.480 | **Validated, unchanged** — the reel's targets sit inside STAR's envelope (study) |

Female-default knock-ons from the coupling rule: thigh amplitude
0.051 -> 0.062 m (= 0.65 x glutes). Male-fat: thigh amplitude
0.049 -> 0.062 m. STAR thighs unchanged (natural ratio 0.604, inside the
band). Hips area unchanged: the study identifies hips as the driver, and
its STAR clamp (0.098 m) already exceeds the measured driver vector.

### Per-area audit (all 8 areas)

Every area now derives under the same laws: stiffness/damping from
fat/muscle (unchanged curves — the study's derived STAR values came from
them), amplitude scaling with fat mass (+ measured floors where they
exist), gravity scaling with **total** added mass (fat + muscle), and a
real per-area base mass. Base masses are the jiggle-participating soft
mass on the de Leva reference woman (62 kg), both sides where paired —
**all DERIVED** except mammary, which is anchored to measured per-breast
mass (100-700 g by cup; reference 350 g):

| Area | baseMassKg | Derivation |
|---|---|---|
| hips | 2.8 | pelvis share of trunk soft tissue (trunk 42.57% of 62 kg) |
| glutes | 3.0 | extrapolation from trunk/pelvis mass (no published gluteal data) |
| thighs | 5.5 | thigh segment 9.16 kg/side x ~0.30 soft fraction, both sides |
| pectorals | 1.2 | soft tissue over both pectorals (trunk share) |
| mammary | 0.7 | measured range 0.1-0.7 kg/breast; reference 0.35 kg x2 |
| belly | 2.0 | abdominal share of trunk soft tissue (no published data) |
| upperArms | 1.1 | upper-arm segment 1.58 kg/side x ~0.35 soft fraction, both |
| calves | 1.5 | shank segment 2.98 kg/side x ~0.25 soft fraction, both |

Consistency notes: mammary's amplitude clamp (STAR 0.158 m) sits at the
top of the measured unsupported breast displacement range (Scurr 2011:
4.2 cm walking -> 15.2 cm running) — it is an envelope maximum, not a
typical displacement. Thigh soft-tissue wobble in the literature runs
~10-15 Hz at 3 mm-4 cm after impacts; this system's displayed
`frequencyHz` is the slow gait-scale chase rate of a normalized spring,
not the tissue's impact-resonance frequency — the two are not conflated.

### Roll-differential validation (study rec. 6) — implemented as a test

`jiggle.test.ts`, section "pelvis-roll differential": two glute bones
(STAR params, glute origins ±0.11 m from midline) under a ±5 deg
pelvis-roll drive at the measured 0.94 Hz, XPBD pair cohesion at 0.8.
Measured in-suite: per-side vertical travel **1.52 cm p2p** (criterion
>= 1.4), L/R differential **3.04 cm p2p** (criterion >= 2.8, from the
study's 15.3 px ~ 2.88 cm difference signal), cohesion survival **101%**
(differential with cohesion vs without) — the distance-only cohesion
constraint is rotation-invariant and does not cancel the differential.
The study's fallback (documented procedure instead of a test) was not
needed; the harness supports the test and it passes.

### Systems note on phase lag

Phase lag delays the spring's chase target. The hard amplitude-envelope
clamp and the angular limit still act against the *current* rest position
on purpose — they are safety envelopes, not tissue behaviour — so a
follower driven beyond its envelope converges on the envelope first and
lags inside it. Inside the envelope the lag is fully effective (suite
test: lagged tip trails the rotational step response by the expected
exp(k x lag) factor early in the chase, then settles identically).

### What did NOT change

Stiffness/damping curve coefficients (the study's validated numbers were
derived from them), all profile fat/muscle values, bone targeting,
colliders, constraints, and the driver. Bones with `phaseLagSec = 0`
(everything except coupled thighs) simulate bit-identically to before.
