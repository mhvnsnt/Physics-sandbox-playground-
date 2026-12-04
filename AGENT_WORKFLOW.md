# AGENT WORKFLOW — how agents work in Physics-sandbox-playground-

**Repo:** `mhvnsnt/Physics-sandbox-playground-` (private) · **Purpose of this file:** the working method for any agent (Muse, Grok, or any other) doing a job in this repo. It pulls this repo's own laws together in one place — it does not replace them. The binding texts are `AGENTS.md`, `HANDOFF.md`, `docs/NO-DATA-LOSS-RULES.md`, and `WORKING-METHOD.md`. · **Set up:** 2026-12-04

---

## 1. Before you touch anything

1. Read `HANDOFF.md` first — it is the pickup doc. Then `ROADMAP.md`, `WORKLOG.md`, `AGENTS.md`, and `WORKING-METHOD.md` (that is `HANDOFF.md` §7's own order). Copy the repo name exactly, trailing `-` included, in every command.
2. Read `WORKSHOP.md` and claim your work on `BOARD.md` — one row, before your first edit.
3. Take the job from `WORK_QUEUE.md` (top unblocked item) or the job the boss named. Resume from the stated next step — never restart, never re-derive finished work (the RESUME-BRIEF method in `AGENTS.md`).
4. Check the tree you are standing on: recent commits on your area, open PRs that touch it, and that your checkout is complete (no sparse/partial tree — see §4). Leave the seven open rule PRs alone unless told to merge/close them.
5. For jiggle work, read `docs/JIGGLE-SYSTEM-SPEC.md`, `docs/JIGGLE-RESEARCH.md`, and the glute-motion study first, and remember the vendored-data rule: `src/physics/jiggle/mass-models.json` is regenerated in `physics-playground-pwa` and re-vendored — never hand-edited here.

## 2. The shape of every job

**Feature branch + PR for everything.** Never push work-in-progress to `main`. The repo's own rule (`HANDOFF.md` §4): "Branch → PR → merge, always. Never push to main directly. Add-only, zero-conflict PRs, no force pushes."

1. **Branch** from current `main`. Name it for the job.
2. **Build in small, finished steps.** Land work in the repo as it completes — the checkpoint-and-save law (`HANDOFF.md` §4): the repo is the save, and nothing lives only in a wipeable scratch location.
3. **Run the gates** (see `PIPELINES.md` §2): `npm test` (which itself runs `tsc --noEmit`, the seven Node smoke tests, the tsx gate, and the jiggle suite), then `npm run build`. If your lane touches the verify scripts or labs, run those too and say so.
4. **Open the PR** with: what changed, what was searched/used that already existed (the pull-in-first rule — PR #19 carries its current wording; the standing practice, proven by the four OSS labs, is to pull in verified existing systems, never hand-build what already exists), the gate results, and proof for anything visual (the sandbox running, on a real screen — the VISUAL-QA-BEFORE-CLAIM law in `AGENTS.md`).
5. **Merge it yourself when — and only when — all of these are true:** GitHub says the PR merges cleanly, the no-deletion guard is green, the deletion list is empty (or the boss added the `approved-deletion` label), and `npm test` + `npm run build` pass. A red, conflicting, or lossy PR stays open with a comment naming the blocker. Do not leave a clean, green PR sitting for the boss to merge by hand.
6. **After merge:** close your `BOARD.md` claim with the state you left, update `HANDOFF.md` in the same PR if the state of the game changed, and log the work in `WORKLOG.md` — date, agent, branch, what, why, source, backups made (with sha256). That log format is the repo's own law, stated at the top of `WORKLOG.md`.

## 3. Secrets and safety checks before every push

- **Run gitleaks before every push** (the no-data-loss rules in `AGENTS.md` name it as part of the merge gate). Note honestly: there is no gitleaks config or workflow in this repo today — so the check is a local step the agent runs and reports, not a CI gate. If you cannot run it, say so in the PR instead of claiming it was run.
- **Credentials never get committed.** `.env` is git-ignored; only `.env.example` (placeholders) is committed. An agent never writes a secret value into a file, a doc, a PR, or a chat report. Names of keys may be written; values may not.
- **Deletion check before every commit and every merge.** Read `git status` and the diff stat. Every deleted file must be one your task meant to delete. A deletion you cannot explain is a hard stop: do not commit, do not push, report what you found. (The anti-clobber laws — written after a 54,456-file wipe in a sister repo, and still waiting in open PRs #6/#7 — and the `no-deletion-guard` workflow enforce the same rule.)
- **Evidence labels.** Research and findings carry the labels `AGENTS.md` defines: FETCH-VERIFIED, SEARCH-VERIFIED, UNVERIFIED, BROWSER-GATED. A source enters a ranked list only as FETCH-VERIFIED with a licence verdict. Never present a search result as "we have it."

## 4. Tree and history discipline

- **Own the tree.** Never commit from a working tree you did not fully populate or verify. Before committing, check the file count against the branch you started from (your own changes aside). A tree missing files you did not delete is damaged — do not sweep it into history.
- **No sparse-commit.** Never commit or push from a sparse or partial checkout; it silently deletes everything it cannot see. If the tree does not match the branch, stop.
- **No history rewriting.** No force-push, no rebase/amend of pushed work, no branch or asset deletion without a backup and the boss's approval (`docs/NO-DATA-LOSS-RULES.md`). Push incrementally.
- **Conflicts: keep both sides.** The merges in this repo's history (PRs #12–#15, #18) were resolved additively, keeping both sides' work. That is the standing pattern. If keeping both sides is impossible, stop and name the conflict — do not pick a winner silently.
- **Back up before disk cleanup**, and sha256-verify the backup (`docs/NO-DATA-LOSS-RULES.md`). Big files are tracked by checksum, not by faith.

## 5. How to report to the boss

- **Plain, simple words.** The boss is an artist and a creative, not a developer. Lead with what he can see: what changed in the sandbox, what to open (on his phone), what happens next. Keep code and file talk to the minority, and translate it when it is needed.
- **Proof, not process.** "Done" means there is evidence: a PR link, test output, the sandbox actually running and looked at. The pre-delivery checklist law (`AGENTS.md`) requires an own-eyes attestation for deliverables — no claim about a visual result you did not look at.
- **Failures first and honestly.** If something is blocked, name the exact blocker, the exact error, and the one step that unblocks it. A gap is never the end of the work — route-switch until it is done or every reasonable route is exhausted with exact errors recorded (the no-gaps / solve-it law, `HANDOFF.md` §4).
- **Log your workflow.** What you did, the tools and settings, and the file paths — in `WORKLOG.md` and in your PR. The next agent resumes from your log, not from zero.
