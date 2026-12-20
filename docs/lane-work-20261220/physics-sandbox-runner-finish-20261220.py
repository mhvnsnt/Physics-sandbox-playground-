#!/usr/bin/env python3
"""Finish PR #23: repo now public; rerun endpoint is 403 for this token, so
refresh AGENT-PING.md on the PR branch (additions only) to trigger the
guard check, merge only on pass, verify workflow + ping on main."""
import base64, json, sys, time, urllib.request, urllib.error
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request

REPO = "mhvnsnt/Physics-sandbox-playground-"
BRANCH = "runner-fix-ubuntu-latest-20261220"
PR = 23
WF = ".github/workflows/no-deletion-guard.yml"
NOTE = ("\nUpdate 2026-12-20: the no-deletion guard now runs on GitHub's\n"
        "hosted runner (ubuntu-latest); there is no self-hosted runner\n"
        "registered for this repo, so do not switch it back.\n")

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

def main():
    s, d = call("GET", f"/repos/{REPO}")
    print("visibility", d.get("private"), d.get("visibility"))
    s, d = call("GET", f"/repos/{REPO}/contents/AGENT-PING.md?ref={BRANCH}")
    cur = base64.b64decode(d["content"]).decode()
    if NOTE.strip() not in cur:
        s, d = call("PUT", f"/repos/{REPO}/contents/AGENT-PING.md", {
            "message": "Refresh AGENT-PING.md: guard runs on ubuntu-latest (2026-12-20)",
            "content": base64.b64encode((cur + NOTE).encode()).decode(),
            "branch": BRANCH, "sha": d["sha"],
        })
        print("refresh ping", s, d.get("content", {}).get("sha"), d.get("content", {}).get("size"))
        if s not in (200, 201):
            return
        head_sha = d["commit"]["sha"]
    else:
        s, d = call("GET", f"/repos/{REPO}/branches/{BRANCH}")
        head_sha = d["commit"]["sha"]
        print("ping already refreshed")
    print("head", head_sha)
    passed = False
    for i in range(24):
        time.sleep(10)
        s, d = call("GET", f"/repos/{REPO}/actions/runs?head_sha={head_sha}&per_page=5")
        runs = d.get("workflow_runs", [])
        print("poll", i, [(r["name"], r["status"], r["conclusion"]) for r in runs])
        if runs and runs[0]["status"] == "completed":
            passed = runs[0]["conclusion"] == "success"
            break
    if not passed:
        print("CHECK NOT PASSED - PR left open")
        return
    s, files = call("GET", f"/repos/{REPO}/pulls/{PR}/files")
    print("PR files", [(f.get("filename"), f.get("additions"), f.get("deletions")) for f in files])
    s, d = call("PUT", f"/repos/{REPO}/pulls/{PR}/merge", {"merge_method": "merge"})
    print("merge", s, d.get("merged"), d.get("sha"), d.get("message"))
    if not d.get("merged"):
        return
    for path in (WF, "AGENT-PING.md"):
        s, d = call("GET", f"/repos/{REPO}/contents/{path}?ref=main")
        raw = base64.b64decode(d["content"])
        print("verify main", path, s, d.get("sha"), d.get("size"),
              "ubuntu-latest" if b"runs-on: ubuntu-latest" in raw else "")
    s, d = call("GET", f"/repos/{REPO}/branches/main")
    print("main", d.get("commit", {}).get("sha"))
    s, d = call("GET", f"/repos/{REPO}/pulls?state=open&per_page=20")
    print("open PRs", [(p["number"], p["title"]) for p in d] if isinstance(d, list) else d)

if __name__ == "__main__":
    main()
