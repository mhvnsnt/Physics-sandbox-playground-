# BOARD — who is working on what in Physics-sandbox-playground- right now

**Repo:** `mhvnsnt/Physics-sandbox-playground-` (private) · **Purpose of this file:** the claim board. It stops two agents from working the same files at the same time without knowing it. · **Set up:** 2026-12-04, adapted from the Bannon repo's `WORK_BOARD.md`

---

**Read this file before you touch game code, the jiggle system, or the vendored data files.** This repo family has already lived the failure this board prevents: on 2026-10-17 a commit in a sister repo deleted 54,456 files and was merged without anyone reading the deletion list (the story is in open PRs #6/#7). Claims, and reading the deletion list, are how that stops happening again.

## The rules

1. **Look before you start.** Read the Active Claims table below, then read the recent commits on the area you are about to touch (`git log --oneline -10 -- <path>`) and check the open PR list. If someone is mid-work in your area, do not start a second, conflicting edit — coordinate in your claim line or pick a different area.
2. **Claim before you edit.** Add one row to Active Claims: today's date, your agent/session name, the exact files or area, and one plain sentence on what you are doing. One claim per work item.
3. **Branch → PR → merge.** All work lands through a feature branch and a PR (see `AGENT_WORKFLOW.md`). Never push work-in-progress to `main`.
4. **Close your claim when you stop**, finished or not, and say the state you left behind (checks green/red, PR number, what is still open). A stale claim older than a day with no commits is free for the next agent to take over — note the takeover in the row.
5. **Deletions are named, never silent.** Before every commit and every merge, read the deletion list. Every deleted file must be one your task meant to delete. The `no-deletion-guard` CI workflow fails any PR that deletes files unless the boss adds the `approved-deletion` label. Full text: `docs/NO-DATA-LOSS-RULES.md`.
6. **No sparse or partial checkouts for commits.** A commit made from a tree that cannot see the whole repo silently deletes what it cannot see. Verify your tree matches the branch before you commit. If the trees do not match, stop.
7. **Do not touch another lane's work.** Never delete or overwrite work another agent left in progress. If it blocks you, say so on this board and in your report. Note the root scratch scripts (`fix_*.cjs`, `update_*.ts/.cjs`, `target_to_delete.txt`) — undocumented does not mean unowned; ask before touching them.

## Active claims

| Date | Agent | Files / area | Doing what | State left behind |
| --- | --- | --- | --- | --- |
| 2026-12-04 | Muse (boss's main session) | Docs only: `WORKSHOP.md`, `BOARD.md`, `WORK_QUEUE.md`, `PIPELINES.md`, `TOOLCHAIN.md`, `AGENT_WORKFLOW.md`, `INDUSTRY_STANDARD.md` (new files, repo root) | Setting up the workshop/studio document set for this repo, matched to its real state | Game files untouched by this change; no deletions |

## Standing ownership (until triage says otherwise)

| Area | State | Note |
| --- | --- | --- |
| Rule-doc PRs #19, #17, #16, #4 | **Unclaimed — needs a triage owner** | Pull-in-first (#19, base is current `main`), pre-made parts first (#17), sourcing rule (#16), merge-it-yourself law (#4). #16/#17 are based on `d9d200d3` (2026-11-16), #4 on an older base — freshness check before any merge. Boss decides merge/close; see `WORK_QUEUE.md` |
| Anti-clobber PRs #6 and #7 | Unclaimed — duplicate pair | Two branches for the same 2026-10-17 law. One is likely a duplicate to close; which one is current is the boss's call per `HANDOFF.md` §6 |
| PR #5 (render-orientation + tpose tools) | Unclaimed | The only open PR that adds tools, not just rules: `docs/RENDER-ORIENTATION.md` + tpose render scripts |
| ROADMAP P1 items | Unclaimed | CSG on a worker, yuka path-following + state machine, on-demand lab chunks, real visual smoke test — see `WORK_QUEUE.md` |
| Stale lane branches (21 total) | Unclaimed | `jiggle/*`, `mass-model-*`, `glute-*`, `feat/dev-sandbox-upgrade-20261015`, `demo/star-jiggle-v3-facefixed`, `handoff-20261122`, `self-improve-wire-20261116` and others whose PRs already merged. No branch gets deleted without a backup + the boss's approval (`docs/NO-DATA-LOSS-RULES.md`) |

## Recently closed

| Date | Agent | What happened |
| --- | --- | --- |
| 2026-11-22 | mhvnsnt (via PR #18) | `HANDOFF.md` pickup doc landed on `main` — current head `a633e85c37c4d7829eb9984446811d331bbdce9c` |
| 2026-11-16 | muse-agent / mhvnsnt (PR #15) | Self-improve methods wired into `AGENTS.md` |
| 2026-11-10 | muse-agent / mhvnsnt (PRs #13, #14) | Jiggle mass-model anchoring + `mass-models.json` re-vendor (fallbacks 27 → 11, Star DERIVED 81.9 kg); jiggle tests 86 → 90 |
| 2026-11-09 | muse-agent / mhvnsnt (PR #12) | Measured glute-motion study applied across the jiggle system |
