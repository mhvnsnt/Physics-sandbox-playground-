# Dev Sandbox Conversation — 2026-10-15

Development dialogue log for the physics sandbox upgrade. The owner's words are
verbatim; assistant replies are summarized faithfully. Source: side chat
"Find Western Heart repo name", 2026-10-15.

---

## 1. Finding the right repo

**Owner:** "Dev sandbox for Western heart that's in my repos, what's the repo name"

**Assistant:** Answered `mhvnsnt/western-heart`.

**Owner:** "No the dev sandbox for it, it's a separate repo"

**Assistant:** Explained the Dev Sandbox is PR #140 (branch `feat/settings-dev-sandbox`,
"Settings > Dev Sandbox: Options screen with embedded dev workbench") inside
`mhvnsnt/western-heart`, merged to main that morning. Verified by listing all 111
repos on his account — no standalone sandbox repo exists.

**Owner:** "It used to be called physics sandbox, then it got added into the western heart game, so there's a physics sandbox repo?"

**Assistant:** Confirmed: `mhvnsnt/Physics-sandbox-playground-` ("Throw, toss, knock over,
stretch, real physics").

**Owner:** "Is there one called ragdoll wrestler?"

**Assistant:** Confirmed: `mhvnsnt/ragdoll-wrestler` ("Ragdoll Wrestler — physics
playground variant (touch demos, drills, 3D model viewer)").

## 2. Scoping the work

**Owner:** "Let's work on this"

**Assistant:** Asked what kind of work — fix something, port more into Western Heart,
or something else.

**Owner:** "Adding to it, testing it"

**Assistant:** Ran the full test pass on `Physics-sandbox-playground-`:
- Lint clean (`tsc --noEmit`), production build succeeds
- Repo regression gate passes all 15 character-pipeline tests
- Jolt WASM loads and joint API works in Node
- Found 2 broken scratch test files in repo root (test-file bugs, not app bugs)
- Browser visual smoke test blocked by this machine's browser policy (localhost blocked)
- Dev and preview servers serve 200, all assets resolve

Then proposed 4 additions and asked which he wanted:
1. Drop-in GLB testing (drag a model in, spawn as ragdoll)
2. Fix the broken test files + real `npm test`
3. Jiggle presets (save/load)
4. Code-split the 7.5MB bundle

## 3. The green light

**Owner:** "I want all of those things wire up all of those things and whatever
doesn't get wired up put it in the queue in the repo as things to get done as we
work um put down everything you say to me and everything I say to you as the
development workspace um conversation the um the dev sandbox conversation dialogue
or whatever development conversation and also um get all of those things and then
look up any free or open source or full stack or like full production grade like
systems that we can pull in and hook up to this anything that would help full stack
turn this into you know help us do all the things that it's already made for but
better and more that's like involved with it in parallel like if it kind of like
branches out like horizontally or vertically you know get all those things pulled
in and wired in because we need a really good development um dev sandbox and
physics workspace to test out different physics and um animations and things here"

**Assistant:** Acknowledged — wiring all four, queuing what doesn't get wired,
logging this conversation, and pulling in verified open-source systems.

## 4. Decisions made

- All four proposed features get wired (no picking — owner wants everything).
- Anything not wired goes into `ROADMAP.md` as queued work with priority + notes.
- This conversation is logged here as the dev-sandbox dialogue record.
- Open-source systems must be verified real before adding: real GitHub repo,
  recent commits, MIT/Apache/BSD license, exists on npm. Nothing redundant with
  Rapier/Jolt without a stated reason. Best tool for each job, no cheap shortcuts.
- Pull in systems that extend the sandbox horizontally (new test domains) or
  vertically (deeper capability in existing domains): physics + animation testing.
- Branch → PR → merge; owner merges the PR himself.

## 5. What got wired (branch `feat/dev-sandbox-upgrade-20261015`)

1. **Drag-and-drop GLB import** — drop `.glb`/`.gltf` anywhere; runs through
   `AssetValidation` (RigAnalyzer crash-guard), spawns as ragdoll test dummy
   via the existing joint setup; toast on success/failure.
2. **Repaired tests + real `npm test`** — `test-jolt-init.js` rewritten to mirror
   `JoltBackendAdapter` init (was crashing on missing layer interfaces);
   `test-gltf.js` converted to ESM and aligned to real exports
   (`dedup`, `textureCompress`, `simplify`, `weld`); `npm test` = lint +
   7 node smoke tests + the tsx regression gate.
3. **Jiggle presets** — named save/load/delete, idb-keyval persistence, JSON
   export/import; ships with Neutral, Soft/Heavy, Stiff/Athletic defaults.
4. **Code-split bundle** — `manualChunks` in `vite.config.ts`: vendor-react,
   vendor-three, vendor-rapier, vendor-jolt, vendor-gltf, vendor-ai. Single
   7.5MB chunk → 6 cacheable chunks (largest: vendor-jolt 3.6MB).
5. **three-bvh-csg@0.0.18 (MIT)** — Fracture Lab: CSG cut/intersect/merge on
   procedural targets with a positioned cutter; results become fixed Rapier
   trimesh colliders.
6. **yuka@0.7.8 (MIT)** — AI Dummy: Vehicle with seek/wander/flee steering
   driving a capsule rig; yuka owns AI state, three.js is presentation.
7. **recast-navigation@0.43.1 (MIT)** — Navmesh Lab: bakes a solo navmesh from
   a test slab via WASM, wireframe overlay viz.
8. **ecctrl@2.0.2 (MIT)** — Drive Test: WASD-drivable Rapier character rig for
   interactive collider/ragdoll validation.

## 6. What got queued (see ROADMAP.md)

- `threejs-particle-fluids` — WebGPU-only, can't drop into the WebGL2-first
  sandbox; revisit with a real WebGPU canvas route.
- `cannon-es` — redundant with Rapier+Jolt; kept as a documented fallback.
- CSG evaluation on a worker (dense meshes can stall the main thread).
- yuka: path-following on the baked navmesh + state machine driving the
  character runtime's animation states.
- recast: tiled navmesh + Detour crowd sim.
- On-demand lab chunk loading (dynamic `import()`).
- Real visual smoke test on a device/browser that allows localhost.
