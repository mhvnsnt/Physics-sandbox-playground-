# PIPELINES — how Physics-sandbox-playground- builds, checks, and ships

**Repo:** `mhvnsnt/Physics-sandbox-playground-` (private) · **Purpose of this file:** the build/release pipeline **as it actually is** in the repo today. Anything proposed but not yet real is labelled **PROPOSED** so nobody mistakes a plan for a working gate. · **Set up:** 2026-12-04

---

## 1. Local pipeline (from `package.json`, name `react-example`, version `0.0.0`)

| Step | Command | What it does |
|---|---|---|
| Run it | `npm run dev` | Vite dev server on port 3000, host `0.0.0.0` |
| Build | `npm run build` | `vite build` — that is the whole build; there is no migration or second step |
| Preview | `npm run preview` | Vite preview of the built bundle |
| Type check ("lint") | `npm run lint` | `tsc --noEmit`. Note the name: this repo's `lint` script is the TypeScript check — there is **no ESLint** in this repo |
| Tests | `npm test` | `npm run lint` **plus** seven Node smoke tests **plus** two tsx suites — see §2 |
| Clean | `npm run clean` | `rm -rf dist server.js` |

Package manager note: both `bun.lock` and `package-lock.json` are committed, and no doc says which is canonical. The scripts are npm-shaped (`npm run …` inside `npm test` itself). Do not regenerate the other lockfile by accident; naming the canonical manager is `WORK_QUEUE.md` item #6.

## 2. Verification — the `npm test` chain (the repo's real gate)

`npm test` runs, in order:

1. `npm run lint` → `tsc --noEmit` (TypeScript, strictness per `tsconfig.json`, which also sets `resolveJsonModule: true` for the vendored mass-models JSON).
2. `node test-jolt.js` — Jolt physics smoke test.
3. `node test-jolt-init.js` — Jolt backend init + gravity assertion (rewritten 2026-10-15 to mirror `JoltBackendAdapter`).
4. `node test-jolt-joint.js` — Jolt joints.
5. `node test-gltf.js` — GLTF loading/exports.
6. `node test-csg.js` — three-bvh-csg (Fracture Lab engine).
7. `node test-yuka.js` — yuka AI.
8. `node test-recast.js` — recast-navigation navmesh.
9. `npx tsx src/tests/runGate.ts` — the in-app test gate.
10. `npx tsx src/physics/jiggle/jiggle.test.ts` — the jiggle suite: 90 assertions at last record (2026-11-10, `WORKLOG.md`), including the GLUTE_STUDY_BAND guards from the measured glute-motion study and the mass-model anchoring tests (Star DERIVED 81.9 kg).

Two more verify scripts exist but are **not** wired into `npm test`: `scripts/verify-pipeline.ts` and `scripts/verify-cross-runtime.ts` (the cross-runtime benchmark files live in `public/`). If your lane touches them, run them by hand and say so in the PR.

The full local gate before a PR, in order: `npm test` → `npm run build`. If a gate is red, the work is not done, whatever the code looks like. Last recorded green full run: 2026-11-10, on the `mass-model-revendor-20261110` branch — proving it on current `main` is `WORK_QUEUE.md` item #1.

## 3. Bundle pipeline (`vite.config.ts`)

- Plugins: `@vitejs/plugin-react`, `@tailwindcss/vite` (Tailwind CSS 4).
- Alias: `@` → repo root.
- `manualChunks` splits the old 7.5 MB single chunk into cacheable vendor chunks: `vendor-react` (react, react-dom, zustand), `vendor-three` (three, three-stdlib, three-mesh-bvh, three-bvh-csg, @react-three/fiber, drei, postprocessing), `vendor-ai` (yuka, recast-navigation, ecctrl), `vendor-rapier` (@react-three/rapier, rapier3d-compat), `vendor-jolt` (jolt-physics), `vendor-gltf` (@gltf-transform/*, meshoptimizer).
- `optimizeDeps.exclude: ['recast-navigation']` — keeps the recast WASM out of dep pre-bundling, per its README.
- Server: HMR/watch are disabled when `DISABLE_HMR=true` (AI Studio environment behaviour — the config comment says do not modify that logic).
- Known follow-up: labs load through the `vendor-ai` chunk with the main bundle; on-demand lab loading is ROADMAP P1 #3.

## 4. Data pipeline — the vendored mass models

`src/physics/jiggle/mass-models.json` is **not authored here**. It is a byte-identical vendored copy of `mhvnsnt/physics-playground-pwa`'s `docs/build-a-bitch/biology-runtime/mass-models.json`, regenerated there by `derive_mass_models.py` and re-vendored here. Never hand-edit it. The record of each re-vendor (source PR, md5, byte count) lives in `WORKLOG.md`: PR #158 vendoring md5 `2c7ac07fa87ce370c5308ce5c067308d`; PR #163 re-vendor (2026-11-10) md5 `ab600ed9bd58033f6e98de9d96afeb0b`, 127,025 bytes, fallbacks 27 → 11, DERIVED records 19 → 35. Consumers: `src/physics/jiggle/massModels.ts` (`anchoredBaseMassKg`, `resolveMassModelProfile`).

## 5. CI (GitHub Actions — what exists today)

Exactly one workflow, in `.github/workflows/`:

### `no-deletion-guard.yml` — "no-deletion-guard"
- **Triggers:** pull requests (opened, synchronize, reopened, labeled, unlabeled).
- **Runs on:** `ubuntu-latest` (GitHub-hosted), checkout with `fetch-depth: 0`.
- **Rule:** if the PR deletes any file, the job fails — unless the PR carries the `approved-deletion` label, which only the boss adds. This is the machine form of `docs/NO-DATA-LOSS-RULES.md`.

### What CI does not do today
- No workflow runs `npm test`, `tsc`, or `npm run build` — on push or on PRs. All verification is local-only right now. That is the biggest pipeline gap in the repo.
- `WORKLOG.md` (2026-11-10) records that GitHub Actions minutes were exhausted until Dec 1, repo-wide, and that "local tests are the operative gate." Whether hosted minutes are available again is unverified — `WORK_QUEUE.md` item #1.

### CI state, honestly
The no-deletion guard will run on the PR that lands this workshop set, and its result is the first CI signal this repo will have produced since the minutes ran out. Do not tell the boss CI is green until a run has been seen green.

## 6. Release pipeline

- There are **no releases** in this repo (`HANDOFF.md` states it directly), no tagging convention, and no deploy workflow.
- The "ship" step today is: merge to `main`. The boss plays the sandbox from a phone link (AI Studio hosting; `.env.example`'s `APP_URL` is the AI Studio-injected host URL) — there is no documented deploy step an agent runs.
- `package.json` version is `0.0.0` and the package name is still the starter `react-example` — there is no versioning practice to describe yet.

## 7. PROPOSED additions (not real yet — do not cite as gates)

1. **PROPOSED — build+test CI.** Add a workflow that runs `npm test` and `npm run build` on push to `main` and on PRs, once Actions capacity is confirmed (queue item #1). This closes the repo's biggest verification gap.
2. **PROPOSED — checksum manifest check.** After `WORK_QUEUE.md` item #5 lands a committed SHA-256 manifest, add a CI step that regenerates it and fails if it differs from the committed one — the same source-vs-shipped sync-check pattern the Bannon repo adopted after its two-agent drift.
3. **PROPOSED — wire the orphan verify scripts in.** Add `scripts/verify-pipeline.ts` and `scripts/verify-cross-runtime.ts` to `npm test` (or document why they stay manual), so no gate exists only in someone's memory.

Each proposal needs its own PR and the boss's go-ahead where it changes a gate. Until merged, they are plans, not pipeline.
