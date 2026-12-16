# HANDOFF — Physics-sandbox-playground-

**Last updated: 2026-11-22 (America/New_York).**
**Repo:** `mhvnsnt/Physics-sandbox-playground-` (PRIVATE), default branch `main`. (Note the trailing `-` in the repo name — copy it exactly.)
**Purpose of this file:** any agent that picks up work here reads this FIRST, then the linked docs. It states what we've done, where we're at, and what we're working toward — so the owner can say "go to this repo, pick up the work" and you just know. Update this file in the same PR whenever the state changes (add, don't delete).

## 1. What this repo is

The physics sandbox playground — a web toy for real physics: throw, toss, knock over, stretch, real physics. A browser sandbox (`index.html`, `scripts/`, `public/`, `assets/`, `docs/`) where the owner can play with physics directly. It is the web-side sibling of `blend-physics-playground` (Blender physics) and `ragdoll-wrestler` (ragdoll demos) — this one is the open sandbox, not a character tool.

At ~1.37 MB it holds the sandbox app plus its own working record: `ROADMAP.md`, `WORKLOG.md`, `sandbox_useframe.txt`, fix scripts (`fix_sandbox.cjs`, `fix_analyzer.cjs`, `check.cjs`). The worklog and roadmap are the record of where this sandbox has been and where it is going — read them first.

## 2. Where we're at

### DONE
- **Sandbox app in place:** `index.html` + scripts + public assets — a playable physics sandbox in the browser.
- **Self-improve methods wired in (2026-11-16, PR #15, merge `d9d200d`):** "see better / think better / work better" wired into the sandbox (commit `2a50b6b`).
- **Mass-model revendor merged (2026-11-10, PR #14, merge `478ffda`).**
- **Last push 2026-11-20** (repo metadata; no new content commits after Nov 16 — the push reflects repo-level activity).

### IN PROGRESS
- **Six open PRs:** PR #17 — "Docs: pre-made parts first rule" (2026-11-20); PR #16 — "Docs: sourcing rule" (2026-11-19); PR #7 — "ANTI-CLOBBER LAWS (owner 2026-10-17 — the DXMMII 54k-file wipe)"; PR #6 — "law: ANTI-CLOBBER LAW (owner 2026-10-17)"; PR #5 — "docs: land render-orientation method + tpose render tools" (`docs/render-orientation`); PR #4 — "docs: add MERGE-IT-YOURSELF LAW (owner 2026-10-15)" (`docs/merge-it-yourself-law`). #6 and #7 are two branches for the same anti-clobber law — check which is current. Next step: a merge/close call on #4, #5, #6, #7, #16, #17.
- **Roadmap / worklog are the next-step record.** What the next sandbox feature is lives in `ROADMAP.md` and `WORKLOG.md`, not in the PR list — read them before starting anything.

### BLOCKED
- **Nothing recorded as blocked in the repo state read 2026-11-22.** No blocked item is named in this repo. The open PRs are awaiting merge/close decisions, not unblocked work.

## 3. What we're working toward

**The goal:** a physics sandbox that feels real in the browser — throw it, knock it over, stretch it, and it behaves like the real thing. A toy the owner can open on his phone and play with, and a proving ground for the physics that land in the games.

**The bar (owner, general):** REAL-SOURCE-ONLY — real parts, wired in; the work proves itself in a live build the owner can open and play with on his phone, never a text-only "done".

**In order:** (1) resolve the six open PRs (#4, #5, #6, #7, #16, #17 — merge or close); (2) next sandbox feature per `ROADMAP.md` / the owner's call; (3) keep it playable from a phone link with no setup steps for him.

## 4. Standing rules that apply here

- **Branch → PR → merge, always.** Never push to main directly. Add-only, zero-conflict PRs, no force pushes.
- **Checkpoint-and-save law:** CHECKPOINT.md first, update after every step; the repo is the save; resume, never restart.
- **No-temp-storage law:** nothing in /tmp or any wipeable location, ever. Everything goes straight into the repo or a durable folder the second it exists.
- **Real-source-only:** every part comes from the actual source code and files, wired up fully. No hand-tooled lookalikes, no fake panels.
- **Anti-clobber law (owner 2026-10-17, the DXMMII 54k-file wipe):** do not clobber other lanes' work. Add, don't overwrite. (Open as PRs #6 and #7 — two branches, same law.)
- **No-gaps / solve-it law:** a gap or block is never the end of the work — route-switch until it's done or every reasonable route is exhausted with exact errors recorded.
- **Phone-only:** the owner opens it on his phone. The sandbox must work there, with no setup steps for him.

## 5. Key files and paths

| What | Where |
|---|---|
| Sandbox app | `index.html`, `scripts/`, `public/`, `assets/` |
| Roadmap / worklog (next steps live here) | `ROADMAP.md`, `WORKLOG.md` |
| Sandbox notes | `sandbox_useframe.txt` |
| Fix / check scripts | `fix_sandbox.cjs`, `fix_analyzer.cjs`, `check.cjs` |
| Agent notes / working method | `AGENTS.md`, `WORKING-METHOD.md` |
| Docs | `docs/` |
| Open PRs | #4 (merge-it-yourself law), #5 (render-orientation + tpose tools), #6 + #7 (anti-clobber law, two branches), #16 (sourcing rule), #17 (pre-made parts first rule) |
| Merged PRs | #14 (mass-model revendor, 2026-11-10), #15 (self-improve wire-in, 2026-11-16) |

There is no root README and no releases in this repo. The repo name ends with a `-` — copy it exactly in every command.

## 6. Open decisions needing the owner

- **Merge or close PRs #4, #5, #6, #7, #16, #17?** #16/#17 are the docs-rule PRs; #4 is the merge-it-yourself law doc; #5 is the render-orientation method + tpose tools; #6/#7 are two branches of the same anti-clobber law (one is likely a duplicate to close). Which branch is current, and whether to merge or close each, is his call — lanes do not decide merges.
- **Next sandbox feature?** The roadmap holds the plan; the priority is his call.
- **No other owner decision is recorded as open in this repo's state.**

## 7. How to pick up

1. Read this HANDOFF.md first, then `ROADMAP.md`, `WORKLOG.md`, `AGENTS.md`, and `WORKING-METHOD.md` (there is no README).
2. Check the six open PRs (#4, #5, #6, #7, #16, #17) — especially whether #6 duplicates #7 — and leave them alone unless told to merge/close.
3. Copy the repo name exactly, trailing `-` included, in every command.
4. Resume from the roadmap/worklog's next step — never restart, never re-derive finished work.
5. Land work branch → PR → merge, add-only. Update this HANDOFF.md in the same PR when the state changes. Prove sandbox changes in the live build on a phone before claiming anything done.

<!-- STANDING-RULES-2026-12-16 -->
## Standing rules (owner, 2026-12-16 — correct by default, never make him repeat these)

- 2D IS 2D, 3D IS 3D LAW (user, 2026-12-16): across all show/cartoon/anime repos, 2D and 3D versions stay separate unless he merges them. Some shows are 2D-only, some 3D-only, some (e.g. Cape Jones) have both. 2D means real 2D animation: drawings, Grease Pencil rigs, generated images/frames and video made the 2D way. 3D means real 3D models/rigs animated the 3D way. Never present 3D from a flat angle or 2.5D as the 2D version, and never present 2D/2.5D as the 3D version. Higgsfield/Kling 4.5/Wan/GPT-6.3 Astra (reel 2026-12-16) get researched, pulled in and wired into all show/cartoon/anime repos under this law: generated video is a 2D-route tool (panels/frames to shots, Grease Pencil cleanup/rigs) and, for 3D shows, previz/reference/inserts only; final 3D stays real 3D rigs in Godot/Blender.

- FINISH FIRST LAW (user, 2026-12-16, all games/shows/everything): agents keep building pipelines, tests, inventories and fixes around the work instead of finishing anything; an animator/studio would have finished Episode 1 by now, AI is supposed to help not hinder, and he has nothing finished to show. From now on every project drives ONE locked-scope finished thing first (rough cut episode, playable match/build) with draft-first proof he can watch/play, polish after. No new pipeline/inventory/perfection lane may jump ahead of the finishable deliverable; reports lead with the finished/watchable/playable thing or exactly what blocks it.

- READY BEFORE CREDITS (user, 2026-12-16): never spend generation credits/money until everything is ready first (script locked, model sheets, start/end frames, prompts, voice, edit timeline) and shown to him; jumping the gun and spending to do it wrong is the failure he keeps catching. Prefer free top-level routes that do as good or better (open weights, daily free tiers) before paid credits.

- ACCOUNTS/TOOLS WIRED INTO REPOS (user, 2026-12-16): everything that can go into show/game work (tools, accounts he authorises, credit routes, top industry-standard method) gets wired directly inside the repos as a non-secret registry/pipeline pack, so he never has to repeat "go get this, go use this, find the best way" to agents again. He has Google AI Pro Flow credits, including a second Google account Marquise Whitaker Gmail account with way more Flow/Veo credits; Higgsfield free account holds 10 welcome credits untouched. No passwords/credential values in repos, ever; saved logins stay in Secure Vault, agent clicks Google/account/Continue.

- CORRECT BY DEFAULT (user, 2026-12-16): work should be done so correct that all he has to do is come in with new ideas. He should not still be repeating something said three months ago a hundred times a day. Every standing rule is applied without being re-asked, checked against the repos/memory/registry before acting and before reporting; if he has to repeat a rule, that is an agent failure to record and fix permanently, not a new instruction.

Tools/accounts registry: docs/higgsfield-anime-pipeline/TOOLS_AND_ACCOUNTS.md in show repos (Flow Pro primary incl. Marquise Whitaker Gmail Pro pool, Higgsfield free 10cr held). Anti-slop: locked model sheets, storyboard start/end frames, Frames-to-Video + Ingredients, one action per short shot, draft-select-retake, Grease Pencil cleanup, edit/sound/captions; never one-prompt text-to-video as finished shot.
<!-- /STANDING-RULES-2026-12-16 -->
