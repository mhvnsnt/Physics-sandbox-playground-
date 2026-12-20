#!/usr/bin/env python3
"""Push Cape/EP01 search report to Physics-sandbox-playground- via PR,
merge only after guard passes, verify on main. Mars 2026-12-20 12:29:
cold open v4 disapproved; search actual Cape/EP01 cuts/material here."""
import base64, json, sys, time, urllib.request, urllib.error
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request

REPO = "mhvnsnt/Physics-sandbox-playground-"
BRANCH = "cape-ep01-search-20261220"
PATH = "docs/cape-ep01-search-20261220.md"
CONTENT = """# Cape Jones / EP01 material search — Physics Sandbox Playground

Mars, 2026-12-20 12:29 CST: cold open v4 is disapproved. This repo was
searched for actual Cape Jones / EP01 cuts and material to work from
instead. Cold open v4 was not used for anything here.

## Result: none found in this repo

- Full file tree searched (214 files on main at search time):
  0 filenames matching cape, ep01, episode, cold, sunset, jones, cut,
  shot, or storyboard.
- GitHub code search in this repo for "Cape Jones", "EP01",
  "cold open", and "Sunset Punch": 0 results each
  (index flagged incomplete, so filename search is the firm part).
- 25 branches checked: 0 branch names matching cape/ep01/cold/sunset/jones.
- Local computer: no local copy of this repo, so no local Cape/EP01
  material for this repo to push.

## All media in this repo (3 files, none of it Cape/EP01)

- docs/demos/star-jiggle-demo.mp4
- docs/demos/star-jiggle-demo-v3-facefixed.mp4
- docs/glute-motion-study-2026-11-08.png

These are physics/jiggle demos, not Cape Jones cuts. They were left
as-is; nothing was deleted and no sole copy was touched.

## Counts

- Cape/EP01 cuts or material found here: 0
- Search report landed in repo: this file
- Still owed from this repo: 0 — there is no Cape/EP01 material here
  to push; actual cuts must come from the Cape Jones / Western Heart
  repos or local Cape folders.
"""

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
    s, d = call("GET", f"/repos/{REPO}/branches/main")
    main_sha = d["commit"]["sha"]
    print("main", main_sha)
    s, d = call("GET", f"/repos/{REPO}/contents/{PATH}?ref=main")
    if s == 200:
        print("already on main", d.get("sha"), d.get("size"))
        return
    s, d = call("POST", f"/repos/{REPO}/git/refs",
                {"ref": f"refs/heads/{BRANCH}", "sha": main_sha})
    print("branch", s, d.get("ref") or d.get("message"))
    s, d = call("PUT", f"/repos/{REPO}/contents/{PATH}", {
        "message": "Docs: Cape/EP01 material search report (Mars, 2026-12-20)",
        "content": base64.b64encode(CONTENT.encode()).decode(),
        "branch": BRANCH,
    })
    print("put", s, d.get("content", {}).get("sha"), d.get("content", {}).get("size"), d.get("message"))
    if s not in (200, 201):
        return
    head_sha = d["commit"]["sha"]
    s, d = call("POST", f"/repos/{REPO}/pulls", {
        "title": "Docs: Cape/EP01 search report — none in this repo (Mars, 2026-12-20)",
        "head": BRANCH, "base": "main",
        "body": "Additions only, 0 deletions. Searched this repo for actual Cape Jones/EP01 cuts and material after cold open v4 was disapproved: none here. Report lists method, the 3 media files that do exist (physics demos, not Cape), and counts.",
    })
    print("PR", s, d.get("number"), d.get("html_url"), d.get("message"))
    if s not in (200, 201):
        s2, d2 = call("GET", f"/repos/{REPO}/pulls?state=open&head=mhvnsnt:{BRANCH}")
        if isinstance(d2, list) and d2:
            d = d2[0]
        else:
            return
    pr = d["number"]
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
        print("CHECK NOT PASSED - PR left open", pr)
        return
    s, d = call("PUT", f"/repos/{REPO}/pulls/{pr}/merge", {"merge_method": "merge"})
    print("merge", s, d.get("merged"), d.get("sha"), d.get("message"))
    if not d.get("merged"):
        return
    s, d = call("GET", f"/repos/{REPO}/contents/{PATH}?ref=main")
    print("verify main", s, d.get("sha"), d.get("size"), "expected", len(CONTENT.encode()))
    s, d = call("GET", f"/repos/{REPO}/branches/main")
    print("new main", d.get("commit", {}).get("sha"))

if __name__ == "__main__":
    main()
