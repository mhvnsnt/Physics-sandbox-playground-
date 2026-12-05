# WORK QUEUE — what gets done next in Physics-sandbox-playground-, in order

**Repo:** `mhvnsnt/Physics-sandbox-playground-` (private) · **Purpose of this file:** the ordered queue. Stabilization first, new features after. Take the top unblocked item; do not skip down the list because a lower item looks more fun. This queue sits on top of `ROADMAP.md` — the roadmap is the feature queue, this is the studio queue, and where they overlap the roadmap item is linked, not copied. · **Set up:** 2026-12-04

Every item says **why**, the **proof** that counts as done, and its **status**. An item is only done when its proof exists and was checked — not when the work was started.

---

## 1. Prove the test gate green on current `main`, and find out if CI can run at all

- **Why:** The local gate is real and strong — `npm test` runs `tsc --noEmit`, seven Node smoke tests (Jolt, Jolt init, Jolt joint, GLTF, CSG, yuka, recast), the tsx gate (`src/tests/runGate.ts`), and the jiggle test suite (90 assertions at last record, 2026-11-10). But the last recorded full run is from 2026-11-10, on a branch, and there is **no CI workflow that runs tests or a build at all** — the only workflow in `.github/workflows/` is the no-deletion guard. `WORKLOG.md` (2026-11-10) also records GitHub Actions minutes exhausted until Dec 1, repo-wide. Nobody can say today, from evidence, that current `main` (head `a633e85c`) passes its own test gate, or whether Actions capacity is back.
- **Proof:** A fresh `npm install` + `npm test` + `npm run build` run against `a633e85c` (or newer), with the result — green, or the exact failing step and error — recorded in `WORKLOG.md`. Plus one sentence, verified in GitHub, on whether Actions minutes are available again.
- **Status:** Not started. First because every other item's "checks green" depends on knowing the gate actually passes.

## 2. Decide the seven open rule/tool PRs

- **Why:** All seven open PRs are docs/rules, and rules sitting in open PRs are not rules — agents on `main` cannot see them. #19 (pull-in-first law, 2026-11-27) is based on current `main` and is the freshest. #17 (pre-made parts first) and #16 (sourcing rule) are based on `d9d200d3` (2026-11-16). #7 and #6 are two branches of the same anti-clobber law — one is a duplicate. #5 adds the render-orientation method + tpose render tools. #4 is the merge-it-yourself law, on the oldest base. `HANDOFF.md` §6 already names this as the boss's open decision; the triage work (state, conflicts, what each PR actually changes, which anti-clobber branch is current) is agent work and comes first.
- **Proof:** Each PR has a recorded verdict — merge, rework (with the named fix), or close with a reason — checked against current `main` for conflicts and with the deletion check clean. The duplicate anti-clobber branch is named explicitly.
- **Status:** Not started. Blocked on nothing except a triage owner (see `BOARD.md`); merge-vs-close is the boss's call.

## 3. Refresh `HANDOFF.md`

- **Why:** It is the pickup doc every agent reads first, and it has already drifted: it says six open PRs (there are seven — #19 landed after it was written), it describes the repo as "~1.37 MB" and lists `scripts/`/`public/` as app parts without naming the Vite + React + Three.js stack in `src/`, and its "last push 2026-11-20" line predates PR #19's branch activity. A stale pickup doc sends every new lane in slightly wrong.
- **Proof:** `HANDOFF.md` updated in a normal PR (add/correct, no silent deletions): correct open-PR count and list, the real stack and entry points, and a fresh size/file count from a full clone.
- **Status:** Not started. Small — do it with item 2's triage, since the PR list is the main correction.

## 4. Root README.md that points to the workshop

- **Why:** There is no root `README.md`. A new agent — or the boss on his phone — has no front door except `HANDOFF.md` and `AGENTS.md`. This workshop set fixes the inside; a short README fixes the front door.
- **Proof:** `README.md` on `main`: what the sandbox is, how to run it (`npm run dev`, port 3000), how to build and test (`npm run build`, `npm test`), and links to `HANDOFF.md`, `WORKSHOP.md`, and `AGENTS.md`. Nothing in it that the linked files contradict.
- **Status:** Not started.

## 5. Committed checksum manifest for the repo's binaries and vendored data

- **Why:** The boss's rule is that big binaries are tracked by checksum manifest. This repo does it right in exactly one place: `src/physics/jiggle/mass-models.json` is a byte-identical vendored copy from `mhvnsnt/physics-playground-pwa`, with md5s recorded in `WORKLOG.md` at each re-vendor. Everything else — `docs/glute-motion-study-2026-11-08.png` (381 KB), the `.simproj`/`.usda` benchmark files in `public/` and `assets/`, `third-party/kawaiiphysics`, `unreal-plugin/` — has no committed hash record. Nobody can prove from the repo alone that a file on disk is the file that was verified.
- **Proof:** A committed SHA-256 manifest covering the binary/vendored files above (path, size, sha256, and for vendored files the source repo + source commit), generated by a repeatable script, with the mass-models entry matching the `WORKLOG.md` record.
- **Status:** Not started.

## 6. Sort out the root scratch scripts — document or retire, never silently delete

- **Why:** The root carries a layer of undocumented one-off scripts: `fix_sandbox.cjs`, `fix_analyzer.cjs`, `check.cjs` (85 bytes), `update_sandbox.cjs`, `update_sandbox.ts`, `update_renderer.ts`, `update_scene_objects.ts`, `update_scene_objects_bvh.ts`, `sandbox_useframe.txt` (12.5 KB), and a file literally named `target_to_delete.txt` (7 KB). Some may still be load-bearing (the WORKLOG's 2026-10-15 entry used a local audit folder and fix scripts); some are plainly spent. An agent who guesses wrong either breaks a workflow or deletes someone's work — the exact failure `docs/NO-DATA-LOSS-RULES.md` exists to prevent. Also unresolved: two lockfiles (`bun.lock` and `package-lock.json`) with no doc saying which package manager is canonical, and a package still named `react-example` at version `0.0.0`.
- **Proof:** Each root script/file has one written line — what it does, whether anything still calls it, keep or retire — in `TOOLCHAIN.md` or a `docs/` note. Retirements, if any, go through a normal PR with the deletions named and the boss's `approved-deletion` label. The canonical package manager is named in writing.
- **Status:** Not started. Investigation is agent work; any deletion is the boss's call.

## 7. ROADMAP P1 items (features — only after 1–6 are moving)

From `ROADMAP.md`, in its own order:

1. **CSG evaluation on a worker** — `runFractureCut` (`src/labs/FractureLabPanel.tsx`) runs on the main thread; dense meshes can stall the UI. Move it behind a Web Worker.
2. **yuka path-following + animation state machine** — wire the baked navmesh into the AI dummy (`FollowPathBehavior` + yuka `StateMachine` driving `AnimationRuntime`).
3. **On-demand lab chunk loading** — labs currently load with the main bundle via the `vendor-ai` chunk; convert lab panels to `React.lazy` + dynamic `import()`.
4. **Real visual smoke test** — load the sandbox on a real device/browser, drop a GLB, run each lab, confirm no console errors and the scene renders. (The headless check is blocked by browser policy; `physics-playground-pwa` is the natural on-phone target.)

- **Proof:** Per `ROADMAP.md`'s own notes, plus the repo's visual-QA law (`AGENTS.md`): anything visual is proven by looking at it running, not by a text claim.
- **Status:** Queued in `ROADMAP.md`; not started under this queue.

## 8. Land this workshop set

- **Why:** This document and its six companions only help if they are in the repo, on `main`, where agents actually read.
- **Proof:** `WORKSHOP.md`, `BOARD.md`, `WORK_QUEUE.md`, `PIPELINES.md`, `TOOLCHAIN.md`, `AGENT_WORKFLOW.md`, `INDUSTRY_STANDARD.md` present at repo root on `main`, via branch → PR → merge, no deletions.
- **Status:** In progress (drafted 2026-12-04; the `BOARD.md` claim row is already written).
