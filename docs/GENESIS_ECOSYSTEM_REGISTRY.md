# Genesis 8/8.1/9 Ecosystem Registry

User Dec 17 2026 verdict: ITF Dev Kit G9 Vol 1, Fitness Body Morph G8/8.1, Breast Implants G9 "really nice" — get everything like that, all free Genesis ecosystem types, into the repos: XXXSL (canonical chunks+manifest), so-real (3D show), Physics-sandbox-playground- (physics), chimera-female-models (GTA female models). Registry entry per pack here; big binaries canonical in XXXSL only, pull from there. Licences recorded, never a gate. WIRED Dec 17, 2026 (user order 15:11 CST): see Wired status section below + XXXSL reports/genesis-wiring-2026-12-17/.

## In hand (landed XXXSL main)
- ITF Dev Kit G9 Vol 1 (intheflesh) FREE Extended Use, sha256 b2215431b5d452484ceb62fe13919209d0991628db80fac9e4145dc698e73af7, XXXSL binaries-pieces/binaries-pieces/renderhub-itf-dev-kit-g9/ — dev kit: anatomy geografts, D-Formers, UV sets, cameras, posing. Use: character creation/texturing all projects.
- Fitness Body Morph G8/8.1 Female (Gymbo) FREE Extended Use, sha256 db9b491e6033f6e105e13db7e7eb23b8e73ca7e8fe167270260d3affaa8641b0, XXXSL renderhub-fitness-body-morph-g8 — HD muscle body + breast/butt dials. Use: athlete bodies XXXSL/show/GTA.
- Breast Implants G9 (matteoio) FREE Extended Use, sha256 84743d647e96b0f4ec4f4933ff156001694cb0734cc9f2d1dc1fff6e789d5f52, XXXSL renderhub-breast-implants-g9 — chest shaping dial. Use: creator chest dials.
- ITF Dev Kit For Genesis 8 Female (intheflesh) FREE Extended Use, claimed Dec 17 2026 (queue 58), sha256 c75847782210dc244f1a2ba7e2e2e6c82f2353fcdf4972f3afd7120f77bf66e7, 4411808 bytes, 57 zip entries clean, XXXSL binaries-pieces/binaries-pieces/renderhub-itf-dev-kit-g8f/ (2 chunks + manifest.json) — G8 twin of ITF Dev Kit G9 Vol 1: Explode Eyes and Teeth morph, single-tile/UDIM/even-density UV sets, texturing pose, zero pose/morph, SubD presets, OBJ export scripts, head/eyes/ears/mouth D-Formers. Source https://www.renderhub.com/intheflesh/itf-dev-kit-for-genesis-8-female Use: G8F character creation/texturing/export all projects.
- Art Theory Body Morphs for G9 (undeadcrabb) FREE Extended Use, queue 59: already in RenderHub My Downloads before Dec 17 2026 (no slot spent), re-download transfer outcome unknown and no archive on disk Dec 17 — download owed next run (no slot needed), not yet landed, do not claim again. Source https://www.renderhub.com/undeadcrabb/art-theory-body-morphs
- Dec 15-16: Amana/Ginzyu/Samantha morphs, TopA2, Fashion Poses, Generation Bridge (G3/8/8.1/9 pose/expression/animation converter), 3 Morphs G9, AC Breast Animation G8, Clothed Chest Morphs G9 — canonical XXXSL, see RENDERHUB_QUEUE.md items 46-57.

## Queued to claim (RenderHub queue 58-79 in XXXSL RENDERHUB_QUEUE.md)
Dev kits/morphs: ITF Merchant Morphs G8F. (ITF Dev Kit G8F landed Dec 17; Art Theory Body Morphs G9 already-owned, download owed.) Expressions: FaceShifter G8F (48 FACS). Characters+outfits+hair: Spirited Girl G9, Modern Ronin HD G9, Mother of Dragons G9, Danielle G9, Naima G9, Evelyn G9, Alia G8F, AN2 G8F, Chameleon ROse 3 G8.1. Clothing/dForce: Body Dress One G8, Sporty Suit Morphs. Poses: Moonlit Sorcery G8F. Skin/props: PinHead G9. Environment/lighting: Fantasy Street Market, G3D Portrait Light, Hot HDRI Tropical Pool, ITF Studio HDRI. Tattoos: ITF Isobel tattoos G8F.
Each claimed pack gets: name, source URL, licence, sha256, canonical XXXSL path, project use — appended here on landing.

## Wired status (Dec 17, 2026)
- G9 morph packs (Amana, Kemel 3, Clothed Chest 14, Breast Implants 7, Samantha G9, Art Theory 158): live dials in genesis9_morphlib_v2 GLB (195 dials, XXXSL binaries-pieces/genesis9-morphlib-v2 chunks+manifest, sha256 825ed673b24f0636d18263c6d7ebec1508400c8b0b1bc28205d8a01da9dd9db8). Godot proof captures dials off/on front+side.
- G8 morph packs (Fitness 4, Ginzyu 2, Samantha G8 2, ITF Explode Eyes/Teeth): blendshape targets on creator pilot GLB via injector, creator sliders in player_creator.json group "Genesis Packs G8". AC Breast Animation spline drives lPectoral/rPectoral, video proof.
- TopA2: fitted piece GLB binaries-pieces/genesis9-topa2-piece/, clearance median 14.4mm min 1.0mm, body whole underneath.
- Poses (Bride/Fashion), dev kits (ITF G8F/G9), Generation Bridge: data JSONs in XXXSL league/data/genesis_packs/; pose menu + Daz Studio 6 bridge run are named next steps, not claimed done.
- so-real: G8 packs dial on G8 cast (Kiriko/Adri/Megami); G9 packs blocked, no G9 body, Generation Bridge route. Physics-sandbox-playground-: preset JSON landed, sliders 0..1 clip negative dials (gap), upload morphlib v2 to dial. blend-physics-playground: Diffeomorphic route, library reassembly gap. chimera-female-models: crosswalk equivalents only, DAZ morphs do not transfer into GTA save.
- Art Theory queue 59 DONE Dec 17 with file hash 298814a7… (identical to Dec 10 landing).


## Dial expansion Dec 17 2026 (queue 80-172, showcase)
Eirie dial showcase landed XXXSL reports/eirie-dial-showcase-2026-12-17/ (Fitness sweep video, hair colours, skin tints+texture sets). 93 free dial/complement packs queued 80-172 in XXXSL RENDERHUB_QUEUE.md with per-item wiring target; claimed packs wire same day as creator dials (G8 pilot/G9 morphlib/so-real/playgrounds/chimera crosswalk). None claimed yet - RenderHub cap spent Dec 17, other sources sign-in gated, zero files in hand, nothing marked owned from listing.

## Fix Dec 17, 2026 evening — AC breast animation direction + implants on Eirie

User verdict 16:23 CST: AC proof animated breasts the wrong direction.
Root cause: driver set bare Quaternion(Vector3.RIGHT, deg) as absolute
bone pose rotation, discarding pectoral rest orientation (breasts collapsed
into chest even at 0 deg; centroid ~30cm up/back). Fixed driver, proven
from Genesis8Female.dsf axes (GLB bone-local X = -DAZ X):
rest_q * Quaternion(Vector3.RIGHT, deg_to_rad(-deg)), same sign both sides.
DAZ rotation/x positive = drop (+8.55 deg peak, 28mm), negative = lift
(-9.31 deg, 31mm), lateral <=2.4mm. Corrected spec:
builds/siren_league_game/league/data/genesis_packs/ac_breast_animation.json;
proof reports/genesis-fix-2026-12-17/ (front+side video, red hair).
Warning: grep other drivers for bare set_bone_pose_rotation deltas.

Breast Implants G9 (matteoio) all 7 variants BREAST IMPLANT 00-06
(06 source modifier id IMPLANTS; no 8th variant) transferred onto Eirie
(G8 pilot, tpl_body_eirie+tpl_face_nanami) as creator dials, group
"Breast Implants G9 on Eirie" in player_creator.json; injector
builds/siren_league_game/league/tools/inject_implants_eirie.py regenerates
creator_pilot_eirie_implants_g9.glb (39.4MB, local only, quota).
Mapping error mean 2.9-3.3cm aligned space; variant 05 extreme by pack
design (16.5cm delta), smooth, named. Front+side pictures per variant in
reports/genesis-fix-2026-12-17/. Board overall ~45%, models in game ~4%.

## Wave 2 dial queue 173-241 (Dec 17 2026)
69 more FREE Genesis 8/8.1/9 dial/complement packs queued in XXXSL RENDERHUB_QUEUE.md items 173-241, report reports/dial-hunt-wave2-2026-12-17/DIAL_HUNT_WAVE2.md in XXXSL. Claimed in hand: 0 (RenderHub cap spent Dec 17; sign-in sources need live browser). Same-day wiring rule per item. Canonical chunks+manifest land in XXXSL when claimed; this registry entry is the cross-repo pointer. Board overall ~45%, models in game ~4%.

## User decision Dec 17, 2026 — Demon G9 struck, replaced

- STRUCK by user Dec 17, 2026: Demon Morph for Genesis 9 (Tomasi Studios, queue 194) — never claim, never re-present. Demon Legs Morph G9 (195, sentionaut/plasma_ring, Renderosity) and Genesis 9 Horns (196, AnasSecret) are separate packs by different authors, not part of the Demon G9 pack — kept in queue.
- REPLACEMENT queue 194: Chidinma for Genesis 8 Female (USB) — elf-inspired adult character, head/body/full/navel/nipple morphs, fibermesh brows, genitalia preset — FREE $0.00 verified Dec 17, default-capable (Genesis-base), licence: verify on claim (record only) — Listing: https://www.renderhub.com/usb/chidinma-for-genesis-8-female — Picture: https://cdn.renderhub.com/usb/chidinma-for-genesis-8-female/chidinma-for-genesis-8-female.jpg — Wire same day: G8 creator character dials + so-real G8 cast candidate, playground dial entries, chimera crosswalk.
- Everything else in queue 60-241 approved by user Dec 17, 2026.

## Dec 19 2026 — Alia (68) + AN2 (69) universal dials
- Landed XXXSL-assets overflow `8c21271` reports/renderhub-2026-12-19-alia-an2/ (chunks+manifest+proof).
- New universal dials: g8f.alia.body (16,556 deltas), g8f.an2.body (16,556), g8f.an2.head (6,074), g8f.an2.skin set (30 textures). G8F direct any G8F model; G9/other via universal crosswalk pipeline.
- Queue 67 Evelyn owned done 0 slots; 68/69 done. 65 Danielle/66 Naima/70 Chameleon downloads running, NOT owned.

## Universal dials wave — Dec 19, 2026 (landed)

Board: **~45% overall / ~4% models in game** (unchanged; no spawn/hub/match play proof in this wave).

- Canonical landing: `mhvnsnt/XXXSL-assets` `reports/universal-dials-2026-12-19/` — universal dial
  registry (718 entries: G8F 278 / G8M 200 / G9 215 / G9Eyes 8 / G9Eyelashes 1 / any-tint 16),
  topology census (63 audited GLBs), CROSSWALK.md, CREATOR_SAVE_FORMAT.md + dial_state schema/example,
  wave A + wave B reports, proof sheets + Kiriko ramp mp4s, chunk manifest.
- `Kiriko-universal-dials.glb` 84,594,132 B sha256
  `7ca8e2f84bf0b41b1b32239f2dffbfac805eefedb2ee262ef698b44a41f2b7a8` — body 414→865 targets
  (254 pack dials + 197 cross-gen `xgen81_*`), panty/brows/lashes/mask follow the 254.
  Chunked base64 (5 chunks, ~24 MB each) in overflow; also chunked in `mhvnsnt/so-real`.
- `SpiritedGirl-G9-universal-dials.glb` 9,611,476 B sha256
  `57da390cebfec07a827e5b183b58c8262530aec2af91330da2576854ec0195e5` — real G9 character body,
  197 body + 8 eyes + 1 lashes = 206 pack81 targets, direct topology. Chunked base64 (1 chunk) in overflow.
- Reassembly + per-chunk hashes: `CHUNKS_MANIFEST.json` in the overflow landing dir.
- Defects carried, exact: Kiriko hair has 0 targets / does not follow any dial; Kiriko
  FaceShifter dials (MouthSmile+JawOpen) pilot-grade — teeth/tongue distort; G9 Spirited Girl
  bald, body-only (no hair/outfit/skeleton, plain eye material); cross-gen `xgen81_*` arms/hands
  correspondence unproven (p95 8.85 cm); BreastsHuge extreme at 1.0 on both G8F models.
- Next: G8F↔G9 barycentric crosswalk validated on 95 shared SY dials; itemise G9 v2 195 ids from
  morphlib_v2 GLB; per-model topology registry; wire dial-state save/apply into creator→spawn/hub/match.

## Dec 19 2026 — Danielle 65 + Naima 66 + Chameleon ROse 3 70 universal dials/characters
- Landed XXXSL-assets overflow reports/renderhub-2026-12-19-bigthree/ (binary 16MiB chunks+MANIFEST+proof; Danielle zip 244,781,717 B sha 7577a8c4, Naima 540,614,726 B sha aff86eaf, Chameleon 305,498,431 B sha 4093d801; zip tests pass).
- Census: Danielle G9 4 morphs (Body 20,198/Head 5,949/nails 707/lashes 2,028 deltas), 12 presets, 61 textures. Naima G9 2 morphs (Body 25,182/Head 5,629), 17 presets, 75 textures. Chameleon ROse 3 G8.1F 171 morph entries with deltas (124 G8F-body incl FBM/FHM, JCM, CTRL, AFE expression; rest outfit/hair/lash/eyepatch pieces), 189 presets, 509 textures.
- 222 universal dial entries registered (universal_dials_bigthree.json): G9 direct any G9 model, G8F direct any G8F/G8.1F model, cross-gen via universal crosswalk, piece morphs via character ERC. Queue 65/66/70 done. Alia/AN2 duplicates hash-identical to 8c21271 swept.
