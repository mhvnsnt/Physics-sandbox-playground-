#!/usr/bin/env python3
"""Physics-sandbox-playground-: switch no-deletion-guard from self-hosted
(0 registered runners, runs queued forever) to ubuntu-latest via PR.
Merge only after the guard check runs and passes on the PR. Verify main.
Mars order 2026-12-20 12:02 CST."""
import base64, hashlib, json, sys, time, urllib.request, urllib.error
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request

REPO = "mhvnsnt/Physics-sandbox-playground-"
BRANCH = "runner-fix-ubuntu-latest-20261220"
WF = ".github/workflows/no-deletion-guard.yml"
OLD = "runs-on: [self-hosted, physics-sandbox]"
NEW = "runs-on: ubuntu-latest"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused")

def call(method, path, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request("https://api.github.com" + path, data=data, method=method)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    req.add_header("User-Agent", "Muse-GitHub-Api")
    if data:
        req.add_header("Content-Type", "application/json")
    add_surrogate_to_request(req, "custom.github-api", allowed_hosts=["api.github.com"])
    try:
        with urllib.request.build_opener(NoRedirect()).open(req, timeout=60) as resp:
            body = resp.read()
            return resp.status, json.loads(body.decode()) if body else {}
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        try:
            return e.code, json.loads(body)
        except Exception:
            return e.code, {"raw": body}

def blob_sha(raw):
    return hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()

def main():
    s, d = call("GET", f"/repos/{REPO}")
    print("repo", s, "private", d.get("private"))
    s, d = call("GET", f"/repos/{REPO}/actions/runners")
    print("runners", s, d.get("total_count"))
    s, d = call("GET", f"/repos/{REPO}/branches/main")
    main_sha = d["commit"]["sha"]
    print("main", s, main_sha)
    s, d = call("GET", f"/repos/{REPO}/contents/{WF}?ref=main")
    cur = base64.b64decode(d["content"]).decode()
    print("workflow on main", s, d.get("sha"), d.get("size"), "self-hosted" if OLD in cur else "already ubuntu-latest" if NEW in cur else "OTHER")
    if NEW in cur and OLD not in cur:
        print("ALREADY FIXED")
        return
    assert OLD in cur
    fixed = cur.replace(OLD, NEW)
    s, d = call("POST", f"/repos/{REPO}/git/refs",
                {"ref": f"refs/heads/{BRANCH}", "sha": main_sha})
    print("create branch", s, d.get("ref") or d.get("message"))
    # current file sha on branch (same as main unless branch pre-existed with fix)
    s, d = call("GET", f"/repos/{REPO}/contents/{WF}?ref={BRANCH}")
    branch_cur = base64.b64decode(d["content"]).decode()
    if branch_cur != fixed:
        s, d = call("PUT", f"/repos/{REPO}/contents/{WF}", {
            "message": "CI: no-deletion-guard runs-on ubuntu-latest (no self-hosted runner registered)",
            "content": base64.b64encode(fixed.encode()).decode(),
            "branch": BRANCH, "sha": d["sha"],
        })
        print("put workflow", s, d.get("content", {}).get("sha"), d.get("content", {}).get("size"), d.get("message"))
        if s not in (200, 201):
            return
        head_sha = d["commit"]["sha"]
    else:
        print("branch already has fix")
        s, d = call("GET", f"/repos/{REPO}/branches/{BRANCH}")
        head_sha = d["commit"]["sha"]
    print("head", head_sha)
    s, d = call("POST", f"/repos/{REPO}/pulls", {
        "title": "CI: switch no-deletion-guard to ubuntu-latest (Mars, 2026-12-20)",
        "head": BRANCH, "base": "main",
        "body": "The guard was runs-on [self-hosted, physics-sandbox] with 0 registered runners, so checks queued forever. Switch to GitHub-hosted ubuntu-latest. One line changed, 0 file deletions. Merge only after the guard check runs and passes on this PR.",
    })
    print("create PR", s, d.get("number"), d.get("html_url"), d.get("message"))
    if s not in (200, 201):
        s2, d2 = call("GET", f"/repos/{REPO}/pulls?state=open&head=mhvnsnt:{BRANCH}")
        print("existing PR", s2, [(p.get("number"), p.get("html_url")) for p in d2] if isinstance(d2, list) else d2)
        if isinstance(d2, list) and d2:
            d = d2[0]
        else:
            return
    pr = d["number"]
    s, files = call("GET", f"/repos/{REPO}/pulls/{pr}/files")
    print("PR files", s, [(f.get("filename"), f.get("status"), f.get("additions"), f.get("deletions")) for f in files] if isinstance(files, list) else files)
    # wait for guard check on head sha
    passed = False
    for i in range(40):
        s, d = call("GET", f"/repos/{REPO}/actions/runs?head_sha={head_sha}&per_page=10")
        runs = d.get("workflow_runs", []) if isinstance(d, dict) else []
        print("check poll", i, [(r["name"], r["status"], r["conclusion"]) for r in runs])
        done = [r for r in runs if r["status"] == "completed"]
        if done:
            passed = all(r["conclusion"] == "success" for r in done)
            break
        time.sleep(15)
    if not passed:
        print("CHECK NOT PASSED - not merging, PR left open", pr)
        return
    s, d = call("GET", f"/repos/{REPO}/pulls/{pr}")
    print("PR mergeable", s, d.get("mergeable"), d.get("mergeable_state"))
    s, d = call("PUT", f"/repos/{REPO}/pulls/{pr}/merge", {"merge_method": "merge"})
    print("merge", s, d.get("merged"), d.get("sha"), d.get("message"))
    if not d.get("merged"):
        return
    s, d = call("GET", f"/repos/{REPO}/contents/{WF}?ref=main")
    raw = base64.b64decode(d["content"])
    print("verify workflow main", s, "sha", d.get("sha"), "expected", blob_sha(fixed.encode()),
          "size", d.get("size"), "expected", len(fixed.encode()), "ubuntu-latest" if NEW.encode() in raw else "MISSING")
    s, d = call("GET", f"/repos/{REPO}/contents/AGENT-PING.md?ref=main")
    print("verify agent-ping main", s, d.get("sha"), d.get("size"))
    s, d = call("GET", f"/repos/{REPO}/branches/main")
    print("new main", s, d.get("commit", {}).get("sha"))
    s, d = call("GET", f"/repos/{REPO}/pulls?state=open&per_page=20")
    print("open PRs", [(p["number"], p["title"]) for p in d] if isinstance(d, list) else d)

if __name__ == "__main__":
    main()
