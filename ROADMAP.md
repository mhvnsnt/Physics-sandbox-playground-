# ROADMAP — Physics Sandbox work queue

Everything worthwhile that did NOT get wired up yet, queued with priority and
notes so it gets done as work continues. (Owner: "whatever doesn't get wired up
put it in the queue in the repo as things to get done as we work.")

Priorities: **P1** = high value, do next · **P2** = valuable, needs a trigger or more groundwork.

---

## P1 — do next

### 1. CSG evaluation on a worker
`three-bvh-csg` evaluation runs on the main thread; dense meshes can stall the
UI. Move `runFractureCut` (in `src/labs/FractureLabPanel.tsx`) behind a Web
Worker (comlink or manual worker + transferable geometry). three-bvh-csg tracks
worker support upstream (issue #14) — check their progress before hand-rolling.

### 2. yuka: path-following + animation state machine
Wire the baked navmesh (Navmesh Lab) into the AI dummy: `FollowPathBehavior`
along a Detour path query, plus a yuka `StateMachine` (idle → seek → flee)
driving the character runtime's animation states (`AnimationRuntime`). This
closes the loop between the navmesh half and the steering half.

### 3. On-demand lab chunk loading
The Labs (fracture/yuka/nav/drive) currently load with the main bundle via the
`vendor-ai` chunk. Convert lab panels to `React.lazy` + dynamic `import()` so
their code (and the WASM they pull) only downloads when a lab is opened.

### 4. Real visual smoke test
The headless visual check is blocked by this machine's browser policy (localhost
navigation blocked). Verify on a real device/browser: load the sandbox, drop a
GLB, run each lab, confirm no console errors and the scene renders. The
`physics-playground-pwa` repo (mobile PWA) is the natural on-phone target.

## P2 — valuable, needs a trigger

### 5. Fluid Lab via `threejs-particle-fluids` (WebGPU)
**Status: evaluated, QUEUED — do not force into the WebGL2 path.**
`dgreenheck/threejs-particle-fluids` (npm `threejs-particle-fluids@0.2.0`, MIT,
three r184 exact) is WebGPU-only with no WebGL fallback — stated verbatim in its
README. It fills a genuine gap (GPU liquids/cloth/smoke at scales the CPU XPBD
solver can't do). Revisit when/if the sandbox gains a WebGPU render route: it
would need an isolated "Fluid Lab" page with its own WebGPU canvas and
`navigator.gpu` feature-detection gating, never shoehorned into the main
WebGL2 canvas. Also needs `build.target: 'es2022'` for top-level await.

### 6. cannon-es as comparison/fallback backend
**Status: evaluated, QUEUED — redundant today.**
`cannon-es@0.20.0` (MIT, 33.6 kB gz, zero-dep) adds no capability Rapier/Jolt
lack (weaker solver, no SIMD/WASM). Keep documented as the WASM-free fallback.
Wire only if a concrete need arises (e.g. deterministic stepping tests without
WASM). Note: the `use-cannon` React wrapper is dead — drive raw cannon-es from
`useFrame` if ever wired. (Owner rule: nothing redundant without a stated reason.)

### 7. recast: tiled navmesh + crowd sim + temp obstacles
The solo bake in Nav Lab covers single-area tests. For larger scenes: tiled
navmesh generation, Detour crowd simulation for multi-dummy tests, and tile-cache
temp obstacles (doors opening/closing during AI tests).

### 8. ecctrl: animation hooks + click-to-move
`ecctrl` ships `EcctrlAnimation` hooks and a `useGame` store with
`setMoveToPoint` (PointToMove mode). Wire these so the drive-test dummy can play
walk/jump animations and be click-driven — useful for AI-driven test scenarios
where yuka sets the move target.

### 9. Jiggle preset sharing with Western Heart
The jiggle preset JSON format (`{ offsets, jiggle }`) is engine-neutral. When the
Western Heart character pipeline is ready, port the preset system (or at least
the export format) so presets authored in the sandbox apply to WH test dummies.

---

## Done (2026-10-15, branch `feat/dev-sandbox-upgrade-20261015`)

- Drag-and-drop GLB import → ragdoll test dummy (+ toast + AssetValidation)
- Repaired root scratch tests; real `npm test` (lint + 7 node smoke tests + gate)
- Jiggle presets: save/load/delete, idb-keyval, JSON export/import, 3 defaults
- Code-split: manualChunks (vendor-react/three/rapier/jolt/gltf/ai)
- three-bvh-csg Fracture Lab · yuka AI Dummy · recast Navmesh Lab · ecctrl Drive Test
- Dev conversation log: `docs/DEV-CONVERSATION-2026-10-15.md`
