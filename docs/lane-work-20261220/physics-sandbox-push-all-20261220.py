#!/usr/bin/env python3
"""Push ALL local Physics-sandbox lane files into the repo via one PR,
merge only after guard passes, verify every file on main size+blob SHA.
Mars order 2026-12-20 17:37 CST: don't hold work hostage on computer."""
import base64, hashlib, json, os, sys, time, urllib.request, urllib.error
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request

REPO = "mhvnsnt/Physics-sandbox-playground-"
BRANCH = "push-all-lane-work-20261220"
DIR = "docs/lane-work-20261220"
LOCAL = os.path.expanduser("~/workspace/repo-inventory")
NAMES = [
    "physics-sandbox-agent-ping-20261220.py",
    "physics-sandbox-runner-fix-20261220.py",
    "physics-sandbox-public-runner-20261220.py",
    "physics-sandbox-runner-finish-20261220.py",
    "physics-sandbox-cape-search-20261220.py",
    "physics-sandbox-tree-20261220.json",
    "physics-sandbox-push-all-20261220.py",
]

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
    files = {}
    for n in NAMES:
        raw = open(os.path.join(LOCAL, n), "rb").read()
        files[n] = raw
        print("local", n, len(raw), blob_sha(raw))
    manifest = "# Physics Sandbox lane work pushed 2026-12-20\n\n"
    manifest += "Mars order 2026-12-20 17:37 CST: push all work, hold nothing hostage on the computer.\n"
    manifest += "These are this lane's local scripts + repo tree snapshot from 2026-12-20 (agent ping, runner fix, public switch, Cape/EP01 search). No secrets, no proprietary Pokemon/Sonic material, no ROMs.\n\n"
    manifest += "| file | bytes | blob SHA |\n|---|---|---|\n"
    for n, raw in files.items():
        manifest += f"| {n} | {len(raw)} | {blob_sha(raw)} |\n"
    files["MANIFEST.md"] = manifest.encode()
    print("manifest", len(files["MANIFEST.md"]), blob_sha(files["MANIFEST.md"]))

    s, d = call("GET", f"/repos/{REPO}/branches/main")
    main_sha = d["commit"]["sha"]
    print("main", main_sha)
    s, d = call("POST", f"/repos/{REPO}/git/refs",
                {"ref": f"refs/heads/{BRANCH}", "sha": main_sha})
    print("branch", s, d.get("ref") or d.get("message"))
    head_sha = main_sha
    for n, raw in files.items():
        s, d = call("PUT", f"/repos/{REPO}/contents/{DIR}/{n}", {
            "message": f"Add lane work {n} (Mars push-all, 2026-12-20)",
            "content": base64.b64encode(raw).decode(),
            "branch": BRANCH,
        })
        print("put", n, s, d.get("content", {}).get("size"), d.get("message"))
        if s not in (200, 201):
            print("STOP put failed")
            return
        head_sha = d["commit"]["sha"]
    s, d = call("POST", f"/repos/{REPO}/pulls", {
        "title": "Push all Physics Sandbox lane work (Mars, 2026-12-20)",
        "head": BRANCH, "base": "main",
        "body": "Additions only, 0 deletions. All local lane files from 2026-12-20 (ping/runner/public/Cape-search scripts + tree snapshot + manifest with sizes and blob SHAs), so no work is held hostage on the computer.",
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
    ok = 0
    for n, raw in files.items():
        s, d = call("GET", f"/repos/{REPO}/contents/{DIR}/{n}?ref=main")
        good = s == 200 and d.get("size") == len(raw) and d.get("sha") == blob_sha(raw)
        ok += good
        print("verify", n, s, d.get("size"), d.get("sha"), "OK" if good else "MISMATCH")
    print(f"VERIFIED {ok}/{len(files)}")
    s, d = call("GET", f"/repos/{REPO}/branches/main")
    print("new main", d.get("commit", {}).get("sha"))

if __name__ == "__main__":
    main()
