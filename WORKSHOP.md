# WORKSHOP — the control room for Physics-sandbox-playground-

**Repo:** `mhvnsnt/Physics-sandbox-playground-` (private — note the trailing `-` in the name, copy it exactly) · **Purpose of this file:** the front door and control room. Every job in this repo starts here. · **Set up:** 2026-12-04

---

## 1. What this game is

The physics sandbox playground — the repo's own description is "Throw, toss, knock over, stretch, real physics." A browser sandbox where the boss can play with real physics directly: rigid bodies, soft-body jiggle, fracture, AI dummies, navmesh, drive tests. It is the web-side sibling of `blend-physics-playground` (Blender physics) and `ragdoll-wrestler` (ragdoll demos) — this one is the open sandbox, not a character tool, and it is a proving ground for physics that later land in the games.

State of the repo at this writing (verified 2026-12-04 by live inventory):

- Default branch `main`, head commit `a633e85c37c4d7829eb9984446811d331bbdce9c` (2026-11-22, merge of PR #18, the HANDOFF.md pickup doc).
- Package name `react-example`, version `0.0.0` (`package.json`) — a starter name that was never renamed; see `WORK_QUEUE.md`.
- There is **no root README.md**. This file is the front door until a queue item lands one.
- **0 open issues** (verified by issue search 2026-12-04) and **7 open pull requests** — all of them docs/rule PRs: #19 (pull-in-first law, 2026-11-27, base is current `main`), #17 (pre-made parts first, 2026-11-20), #16 (sourcing rule, 2026-11-19), #7 and #6 (two branches of the same anti-clobber law, 2026-10-17), #5 (render-orientation method + tpose tools), #4 (merge-it-yourself law). That backlog is the real state of the project; see `BOARD.md` and `WORK_QUEUE.md`.
- 21 branches exist, including stale lane branches (`jiggle/*`, `mass-model-*`, `glute-*`, `feat/dev-sandbox-upgrade-20261015`, `demo/star-jiggle-v3-facefixed`) whose PRs already merged — nobody has pruned them.
- The only CI workflow is the no-deletion guard. There is **no build/test CI workflow** — see `PIPELINES.md`. `WORKLOG.md` (2026-11-10) records that GitHub Actions minutes were exhausted until Dec 1; whether CI capacity is back is unverified.

## 2. Where everything lives

| Thing | Place |
|---|---|
| Pickup doc (read first) | `HANDOFF.md` (last updated 2026-11-22 — its "six open PRs" count is now stale; there are seven) |
| Agent law (binding) | `AGENTS.md` — no-data-loss rules + the self-improve kit wired in 2026-11-16 (canonical home: `mhvnsnt/physics-playground-pwa`, `docs/build-a-bitch/tools/self-improve/`) |
| Working method | `WORKING-METHOD.md` — source material is a construction kit; anything proprietary is replaced with the boss's own original material |
| Roadmap / queued work | `ROADMAP.md` (P1/P2 queue), `WORKLOG.md` (dated log of every change, with hashes) |
| App entry | `index.html`, `src/main.tsx`, `src/App.tsx`, `src/store.ts` (Zustand store) |
| Game source | `src/` — `physics/` (incl. `physics/jiggle/`), `character/`, `components/`, `interaction/`, `motion/`, `materials/`, `labs/`, `diagnostics/`, `integrations/`, `interop/`, `assets/`, `tests/` |
| Labs | `src/labs/` — Fracture Lab (three-bvh-csg), AI Dummy (yuka), Navmesh Lab (recast-navigation), Drive Test (ecctrl) |
| Root smoke tests | `test-jolt.js`, `test-jolt-init.js`, `test-jolt-joint.js`, `test-gltf.js`, `test-csg.js`, `test-yuka.js`, `test-recast.js` — all wired into `npm test` |
| Verify scripts | `scripts/verify-pipeline.ts`, `scripts/verify-cross-runtime.ts` |
| Docs | `docs/` — jiggle research + system spec, glute-motion study (2026-11-08, with chart PNG), no-data-loss rules, OpenUSD evaluation, Unreal repository audit, system mapping matrix, `docs/demos/` |
| Public / assets | `public/` (cross-runtime benchmark `.simproj` / `.usda` files), `assets/` (`.aistudio`, benchmark simproj), `third-party/kawaiiphysics`, `unreal-plugin/` |
| Root scratch / fix scripts | `fix_sandbox.cjs`, `fix_analyzer.cjs`, `check.cjs`, `update_sandbox.cjs/.ts`, `update_renderer.ts`, `update_scene_objects.ts`, `update_scene_objects_bvh.ts`, `sandbox_useframe.txt`, `target_to_delete.txt` — undocumented one-off scripts; see `WORK_QUEUE.md` before touching or deleting any of them |
| CI | `.github/workflows/no-deletion-guard.yml` only — see `PIPELINES.md` |
| This workshop set | `WORKSHOP.md`, `BOARD.md`, `WORK_QUEUE.md`, `PIPELINES.md`, `TOOLCHAIN.md`, `AGENT_WORKFLOW.md`, `INDUSTRY_STANDARD.md` |

## 3. Reading order for any new job

1. `HANDOFF.md` — what is done, what is stuck, what the goal is. It is the pickup doc.
2. `AGENTS.md` — the law: no-data-loss rules first, then the self-improve methods (evidence labels, visual-QA-before-claim, resume-brief, pre-delivery checklist).
3. `ROADMAP.md` and `WORKLOG.md` — the next steps and the record. `HANDOFF.md` is explicit: what the next sandbox feature is lives there, not in the PR list.
4. This file, then `BOARD.md` (claim your work), `WORK_QUEUE.md` (what is next), `PIPELINES.md` and `TOOLCHAIN.md` (how it builds and with what).
5. The `docs/` file for your exact lane before you touch that lane (jiggle work: `docs/JIGGLE-SYSTEM-SPEC.md` + `docs/JIGGLE-RESEARCH.md` + the glute-motion study).

## 4. The boss's rules (apply to every job here)

- **The boss is the boss.** Direct, plain words, work and results first. Report what landed, with proof — never claim "done" without evidence you actually checked. Proof for this repo means the sandbox actually running — the boss opens it on his phone (`HANDOFF.md`: "Phone-only… no setup steps for him").
- **Stabilization before new features.** A red test, a stuck pipeline, or an untriaged backlog gets fixed before anything new gets built. The queue in `WORK_QUEUE.md` is ordered that way on purpose.
- **Branch → PR → merge, always.** Never push to `main` directly. Add-only, no force pushes (`HANDOFF.md` §4).
- **Big binaries are tracked by checksum manifest, not by faith.** The one good example already here: the vendored `src/physics/jiggle/mass-models.json` is a byte-identical copy from `mhvnsnt/physics-playground-pwa` with its md5 recorded in `WORKLOG.md` (current md5 `ab600ed9bd58033f6e98de9d96afeb0b`, re-vendored 2026-11-10). There is no committed checksum manifest for the rest of the repo's binaries — closing that gap is a queue item.
- **Credentials never get committed.** Real secrets live in `.env` (git-ignored) or GitHub repo secrets. Only `.env.example` is committed, with placeholders only. Its keys are `GEMINI_API_KEY` and `APP_URL` — names only, never values, in any doc or commit.
- **Real-source-only.** Every part comes from actual source code and files, wired up fully. No hand-tooled lookalikes, no fake panels (`HANDOFF.md` §4). Pull in pre-made parts first — that rule is literally waiting in open PRs #17/#19.
- **No deletions without the check.** Read the deletion list before every commit and merge. The no-deletion guard workflow enforces this on PRs; `docs/NO-DATA-LOSS-RULES.md` is the full text.
- **Checkpoint and save.** The repo is the save; resume from the roadmap/worklog, never restart (`HANDOFF.md` §4).

## 5. How a job starts and ends

**Start:** read in the order above → check `BOARD.md` for active claims → add your claim row → take the top unblocked item from `WORK_QUEUE.md` (or the job the boss named) → cut a feature branch.

**End:** checks green (`npm test` — see `PIPELINES.md`) → PR opened with proof attached → merged only when it merges cleanly, the no-deletion guard is green, and the deletion list is clean → claim row on `BOARD.md` closed with the state you left behind → `HANDOFF.md` updated in the same PR if the state of the game changed → work logged in `WORKLOG.md` (the repo's own law: date, agent, branch, what, why, source, backups with sha256).

If any step cannot be done, say which one, why, and what would unblock it. A named blocker with a next step is a result; silence is not.
