# WORKLOG — mhvnsnt/Physics-sandbox-playground-

Owner law: log every change — date, agent, branch, what, why, source, backups made (with sha256).

## 2026-10-15 — Muse (coordinator subagent) — branch `feat/dev-sandbox-upgrade-20261015`
- **chore: sync package-lock.json with package.json** — `npm ci` was broken (lock out of sync with package.json deps); `npm install` regenerated the lock entries (13+/3-). No dependency version changes beyond lockfile alignment. Why: reproducible installs for CI/dev. Source: local `npm install` in `~/workspace/physics-sandbox-audit`.

## 2026-10-15 — Muse (coordinator subagent) — branch `feat/dev-sandbox-upgrade-20261015`
- **feat: drag-and-drop GLB import** (42fa438) — window-level drop zone; GLTFLoader parse → AssetValidation → addSavedModelFromBuffer → spawnModel(modelId, 'ragdoll'); toast system in store. Why: owner-approved addition #1.
- **fix: repaired root scratch tests + npm test** (f3b1ae7) — test-jolt-init.js rewritten to mirror JoltBackendAdapter init (+ gravity assertion); test-gltf.js ESM-fixed and aligned to real exports; `npm test` = lint + 7 node smoke tests + tsx gate. Why: owner-approved addition #2.
- **feat: jiggle presets** (6c5b1c4) — JigglePreset model, idb-keyval persistence, JSON export/import, 3 seeded defaults (Neutral, Soft/Heavy, Stiff/Athletic), JigglePresetBar UI per spawned model. Why: owner-approved addition #3.
- **perf: code-split bundle** — vite manualChunks (vendor-react/three/rapier/jolt/gltf/ai); 7.5MB single chunk → 6 cacheable chunks. Why: owner-approved addition #4.
- **feat: OSS labs** (d3576e6) — three-bvh-csg@0.0.18 Fracture Lab, yuka@0.7.8 AI Dummy, recast-navigation@0.43.1 Navmesh Lab, ecctrl@2.0.2 Drive Test; Labs section in ControlPanel; src/labs/labStore.ts; node smoke tests test-csg/test-yuka/test-recast. All four verified real (GitHub + npm) before adding: MIT licenses, active or stable. Why: owner directive to pull in verified open-source systems.
- **chore: lockfile** (86e5c0f) — package-lock.json for the 4 new deps.
- **docs** — docs/DEV-CONVERSATION-2026-10-15.md (verbatim owner dialogue log), ROADMAP.md (queued work with priorities).
- No deletions, no force-push, no history rewrite. All on feature branch; PR opened, NOT merged (owner merges).

## 2026-10-19 — Muse (jiggle lane subagent) — branch `jiggle/spring-bone-system`
- **feat: spring-bone jiggle physics system** — per-area spring simulation (verlet, world-space) for soft tissue: 8 areas (hips, glutes, thighs, pectorals, mammary, belly, upperArms, calves), each with fat/muscle mass inputs driving stiffness/damping/amplitude/gravity via `deriveParams`. Fat softens + enlarges jiggle; muscle stiffens + tightens (Tekken 8 style, never zero). VRM-standard parameter names. Files: `src/physics/jiggle/JiggleAreas.ts`, `JiggleBoneSystem.ts`, `JiggleProfiles.ts` (STAR_PROFILE intensity 1.25, FEMALE_ROSTER_SCALE, MALE_FAT_ROSTER_SCALE), `JiggleBoneDriver.ts` (DeformationDriver integration), `jiggle.test.ts` (27 tests passing via `npx tsx`), `src/components/JiggleSliders.tsx` (phone-first per-area Fat/Muscle sliders + bounce intensity for the Creation Suite UI). `src/store.ts`: JigglePreset extended with optional `areas` + `intensity` (backward compatible). `package.json`: test script includes jiggle tests. Docs: `docs/JIGGLE-RESEARCH.md` (WWE 2K / Tekken / DOA Yawaraka findings), `docs/JIGGLE-SYSTEM-SPEC.md` (param spec + roster scale table). Why: owner order 2026-10-18 — Star needs real jiggly hips/glutes/thighs; jiggle scales across female + male-fat rosters driven by fat mass per area, muscular masses jiggle too. Research: no game's internal fat→jiggle curve is public; curves are our own engineering on verified physical intuition.
