#!/usr/bin/env python3
"""Physics-sandbox-playground-: private repo blocked GitHub-hosted runner
(job failed with no runner assigned). Tree inventory checked 2026-12-20:
214 files, code/docs, MIT third-party license, no ROM/GLB/Pokemon/Sonic
assets. Per Mars order 12:02 CST, make public for the moment, rerun the
guard check on PR #23, merge only on pass, verify main size+SHA."""
import base64, hashlib, json, sys, time, urllib.request, urllib.error
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request

REPO = "mhvnsnt/Physics-sandbox-playground-"
PR = 23
WF = ".github/workflows/no-deletion-guard.yml"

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
    print("before private", d.get("private"), d.get("visibility"))
    if d.get("private"):
        s, d = call("PATCH", f"/repos/{REPO}", {"private": False})
        print("make public", s, d.get("private"), d.get("visibility"), d.get("message"))
    s, d = call("GET", f"/repos/{REPO}")
    print("after private", d.get("private"), d.get("visibility"))
    if d.get("private"):
        print("STILL PRIVATE - stop")
        return
    s, d = call("GET", f"/repos/{REPO}/pulls/{PR}")
    head_sha = d["head"]["sha"]
    print("PR", PR, d.get("state"), "head", head_sha)
    if d.get("merged"):
        print("already merged")
    else:
        # rerun failed jobs for latest run on head, else trigger via rerun of any run
        s, d = call("GET", f"/repos/{REPO}/actions/runs?head_sha={head_sha}&per_page=5")
        runs = d.get("workflow_runs", [])
        print("runs", [(r["id"], r["status"], r["conclusion"], r["run_attempt"]) for r in runs])
        if runs:
            rid = runs[0]["id"]
            s, d = call("POST", f"/repos/{REPO}/actions/runs/{rid}/rerun-failed-jobs")
            print("rerun failed jobs", s, d.get("message") if isinstance(d, dict) else d)
        passed = False
        for i in range(40):
            time.sleep(15)
            s, d = call("GET", f"/repos/{REPO}/actions/runs?head_sha={head_sha}&per_page=5")
            runs = d.get("workflow_runs", [])
            print("poll", i, [(r["id"], r["status"], r["conclusion"], r["run_attempt"]) for r in runs])
            if runs and runs[0]["status"] == "completed" and runs[0]["run_attempt"] >= 2:
                passed = runs[0]["conclusion"] == "success"
                break
        if not passed:
            print("CHECK STILL NOT PASSED - PR left open")
            return
        s, files = call("GET", f"/repos/{REPO}/pulls/{PR}/files")
        print("PR files", [(f.get("filename"), f.get("additions"), f.get("deletions")) for f in files])
        s, d = call("PUT", f"/repos/{REPO}/pulls/{PR}/merge", {"merge_method": "merge"})
        print("merge", s, d.get("merged"), d.get("sha"), d.get("message"))
        if not d.get("merged"):
            return
    s, d = call("GET", f"/repos/{REPO}/contents/{WF}?ref=main")
    raw = base64.b64decode(d["content"])
    print("verify workflow main", s, d.get("sha"), d.get("size"),
          "ubuntu-latest" if b"runs-on: ubuntu-latest" in raw else "MISSING",
          "self-hosted" if b"self-hosted" in raw else "no-self-hosted")
    s, d = call("GET", f"/repos/{REPO}/contents/AGENT-PING.md?ref=main")
    print("verify agent-ping main", s, d.get("sha"), d.get("size"))
    s, d = call("GET", f"/repos/{REPO}/branches/main")
    print("main", d.get("commit", {}).get("sha"))
    s, d = call("GET", f"/repos/{REPO}/pulls?state=open&per_page=20")
    print("open PRs", [(p["number"], p["title"]) for p in d] if isinstance(d, list) else d)

if __name__ == "__main__":
    main()
