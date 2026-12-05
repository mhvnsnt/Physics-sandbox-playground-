# TOOLCHAIN — the tools Physics-sandbox-playground- is built with

**Repo:** `mhvnsnt/Physics-sandbox-playground-` (private) · **Purpose of this file:** every tool in the chain, with the version the repo itself declares. Versions below come from `package.json` (read 2026-12-04) — if a version is not listed there, this file says so instead of guessing. · **Set up:** 2026-12-04

---

## 1. Core build chain

| Tool | Version (per `package.json`) | Used for |
|---|---|---|
| Vite | `^6.2.3` (devDependency) | The build and dev server (`vite.config.ts`, port 3000) |
| TypeScript | `~5.8.2` (devDependency) | All game code; `npm run lint` = `tsc --noEmit`. Config: `tsconfig.json` (incl. `resolveJsonModule: true`) |
| Node.js | version not pinned in `package.json` (no `engines` field) | Runs the root smoke tests and, via `tsx`, the TS test suites |
| tsx | `^4.21.0` (devDependency) | Runs `src/tests/runGate.ts` and `src/physics/jiggle/jiggle.test.ts` inside `npm test` |
| esbuild | `^0.25.0` (devDependency) | Transpile support under Vite/tsx |
| Bun | not a declared dependency | `bun.lock` is committed alongside `package-lock.json`, but no script or workflow in this repo invokes Bun. Which package manager is canonical is undecided — `WORK_QUEUE.md` item #6 |

There is **no ESLint, no Prettier, and no test framework** in this repo: the tests are plain Node scripts and tsx-run TypeScript files with their own assertions (the jiggle suite counts its own assertions — 90 at last record).

## 2. The game stack (key dependencies, all from `package.json`)

| Tool | Version | Used for |
|---|---|---|
| React / React DOM | `^19.0.1` | UI and scenes |
| Three.js | `^0.184.0` (types `@types/three` `^0.184.1`) | 3D rendering |
| @react-three/fiber | `^9.6.1` | React renderer for Three.js |
| @react-three/drei | `^10.7.8` | Three.js helpers / loaders |
| @react-three/postprocessing | `^3.0.4` | Post-processing effects |
| @react-three/rapier | `^2.2.0` | Rapier rigid-body physics (React binding) |
| jolt-physics | `^1.1.0` | Jolt rigid-body physics (WASM) — the second physics engine; root `test-jolt*.js` smoke tests cover it |
| three-mesh-bvh | `^0.9.14` | BVH geometry queries / collision |
| three-bvh-csg | `^0.0.18` | CSG fracture cuts (Fracture Lab) |
| yuka | `^0.7.8` | AI steering / game AI (AI Dummy lab) |
| recast-navigation | `^0.43.1` | Navmesh generation (Navmesh Lab); WASM excluded from Vite dep pre-bundling |
| ecctrl | `^2.0.2` | Character controller (Drive Test lab) |
| @gltf-transform/core, /extensions, /functions | `^4.5.0` | Reading and transforming GLB/GLTF assets |
| meshoptimizer | `^1.2.0` | Mesh optimisation / meshopt decode |
| three-stdlib | `^2.36.1` | Three.js utilities |
| zustand | `^5.0.14` | State (`src/store.ts`) |
| idb-keyval | `^6.2.4` | IndexedDB persistence (jiggle presets) |
| motion | `^12.23.24` | UI animation |
| lucide-react | `^0.546.0` | Icons |
| Tailwind CSS | `^4.1.14`, via `@tailwindcss/vite` `^4.1.14` (+ autoprefixer `^10.4.21`) | Styling (`src/index.css`) |
| @google/genai | `^2.4.0` | Gemini API (AI Studio applet origin — see §4) |
| express | `^4.21.2` (+ `@types/express`) | Present as a dependency; no server entry is wired into the current scripts (`clean` still removes a `server.js` the build no longer produces — starter residue) |
| dotenv | `^17.2.3` | Env loading |

Two physics engines (Rapier **and** Jolt) is deliberate in this repo — it is a sandbox for comparing real physics, and the cross-runtime benchmark files in `public/` (`benchmark_cross_runtime.simproj`, `.usda`, `_ue5.simproj`) plus `scripts/verify-cross-runtime.ts` exist for exactly that comparison. `ROADMAP.md` P2 #6 records the evaluated verdict on a third (cannon-es: redundant today, documented fallback only).

## 3. Repo scripts and lanes

- `scripts/verify-pipeline.ts`, `scripts/verify-cross-runtime.ts` — verification lanes; **not** wired into `npm test` (see `PIPELINES.md` §2).
- `src/tests/runGate.ts` — the in-app test gate, run by `npm test`.
- `src/physics/jiggle/` — the spring-bone jiggle system: `massModels.ts` (mass-model anchoring), `mass-models.json` (vendored data — never hand-edit, see `PIPELINES.md` §4), `jiggle.test.ts` (90 assertions).
- `src/labs/` — the four OSS labs: Fracture (three-bvh-csg), AI Dummy (yuka), Navmesh (recast-navigation), Drive Test (ecctrl). All four libraries were verified real (GitHub + npm, MIT) before being added (2026-10-15, `WORKLOG.md`).
- Root one-off scripts — `fix_sandbox.cjs`, `fix_analyzer.cjs`, `check.cjs`, `update_sandbox.cjs/.ts`, `update_renderer.ts`, `update_scene_objects.ts`, `update_scene_objects_bvh.ts` — undocumented fix/update scripts from earlier sessions. Status unknown; `WORK_QUEUE.md` item #6 sorts them out. Do not delete or rely on them blindly.
- `third-party/kawaiiphysics` — vendored third-party physics (KawaiiPhysics). `unreal-plugin/` — the Unreal-side plugin lane; `docs/OPENUSD_EVALUATION.md` and `docs/UNREAL_REPOSITORY_AUDIT.md` are its paper trail, and `public/`'s `.usda` file is the OpenUSD benchmark asset.

## 4. Environment and agent tooling

| Piece | What it is |
|---|---|
| `.env.example` | The only committed env file. Keys: `GEMINI_API_KEY` (injected by AI Studio at runtime from user secrets), `APP_URL` (AI Studio-injected host URL). Placeholders only — real values never enter the repo |
| AI Studio origin | This app began as a Google AI Studio applet (`metadata.json`, `assets/.aistudio`, the `DISABLE_HMR` handling in `vite.config.ts`). That is context, not a build step |
| Self-improve kit | Canonical home is another repo: `mhvnsnt/physics-playground-pwa`, `docs/build-a-bitch/tools/self-improve/`. `AGENTS.md` points at it — do not fork the kit into this repo |
| Source of the mass data | `mhvnsnt/physics-playground-pwa`, `docs/build-a-bitch/biology-runtime/mass-models.json`, generated by `derive_mass_models.py` there |
