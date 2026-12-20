#!/usr/bin/env python3
"""Land AGENT-PING.md at repo root via PR (additions only), verify on main.
Mars ping 2026-12-20 for mhvnsnt/Physics-sandbox-playground-."""
import base64, hashlib, json, sys, urllib.request, urllib.error
sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request

REPO = "mhvnsnt/Physics-sandbox-playground-"
BRANCH = "agent-ping-20261220"
CONTENT = """# AGENT PING — Physics Sandbox Playground

Mars, 2026-12-20. Agents are contacted through this repo plus chat.
If you are an agent on another account or another computer working in
this repo, do this now:

1. Message Mars / your owner in your own chat. That chat is how you
   reach him; he cannot message you directly through this repo.
2. Check your storage and report it in that message: free space and
   percent used, including any temp drive.
3. Inventory your local work for THIS repo only.
4. Push it PR-only, additions only, 0 file deletions, and verify it is
   actually on main after merge (size + SHA match). A push receipt or
   an open PR is not verification.
5. Clean only verified duplicates. Never delete a sole copy, never
   delete a checkpoint, never delete a version Mars has seen that is
   not verified in the repo.
6. Report any blocker plainly in your chat instead of stopping silent.
7. Report counts with percentages: in-repo / needs-Mars-input /
   still-owed.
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

def blob_sha(text):
    raw = text.encode()
    return hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()

def main():
    s, d = call("GET", f"/repos/{REPO}/branches/main")
    main_sha = d["commit"]["sha"]
    print("main", s, main_sha)
    s, d = call("GET", f"/repos/{REPO}/contents/AGENT-PING.md?ref=main")
    print("agent-ping on main", s, d.get("sha"), d.get("size"))
    if s == 200:
        print("ALREADY PRESENT")
        return
    s, d = call("POST", f"/repos/{REPO}/git/refs",
                {"ref": f"refs/heads/{BRANCH}", "sha": main_sha})
    print("create branch", s, d.get("ref") or d.get("message"))
    s, d = call("PUT", f"/repos/{REPO}/contents/AGENT-PING.md", {
        "message": "Add AGENT-PING.md: Mars agent contact + push/clean rules (2026-12-20)",
        "content": base64.b64encode(CONTENT.encode()).decode(),
        "branch": BRANCH,
    })
    print("put file", s, d.get("content", {}).get("sha"), d.get("content", {}).get("size"), d.get("message"))
    if s not in (200, 201):
        return
    s, d = call("POST", f"/repos/{REPO}/pulls", {
        "title": "Add AGENT-PING.md (Mars, 2026-12-20)",
        "head": BRANCH, "base": "main",
        "body": "Additions only, 0 deletions. Agent contact ping at repo root: other-account agents message Mars in their own chat, check storage, push verified work PR-only, clean only verified duplicates, report blockers and counts with percentages.",
    })
    print("create PR", s, d.get("number"), d.get("html_url"), d.get("message"))
    if s not in (200, 201):
        s2, d2 = call("GET", f"/repos/{REPO}/pulls?state=open&head=mhvnsnt:{BRANCH}")
        print("existing PR check", s2, [(p.get("number"), p.get("html_url")) for p in d2] if isinstance(d2, list) else d2)
        if isinstance(d2, list) and d2:
            d = d2[0]
        else:
            return
    pr = d["number"]
    s, files = call("GET", f"/repos/{REPO}/pulls/{pr}/files")
    print("PR files", s, [(f.get("filename"), f.get("status"), f.get("additions"), f.get("deletions")) for f in files] if isinstance(files, list) else files)
    deletions = sum(f.get("deletions", 0) for f in files) if isinstance(files, list) else -1
    if deletions != 0:
        print("BLOCKED deletions != 0, not merging")
        return
    s, d = call("GET", f"/repos/{REPO}/pulls/{pr}")
    print("PR mergeable", s, d.get("mergeable"), d.get("mergeable_state"))
    s, d = call("PUT", f"/repos/{REPO}/pulls/{pr}/merge", {"merge_method": "merge"})
    print("merge", s, d.get("merged"), d.get("sha"), d.get("message"))
    if not d.get("merged"):
        return
    s, d = call("GET", f"/repos/{REPO}/contents/AGENT-PING.md?ref=main")
    print("verify main", s, "sha", d.get("sha"), "expected", blob_sha(CONTENT),
          "size", d.get("size"), "expected", len(CONTENT.encode()))
    s, d = call("GET", f"/repos/{REPO}/branches/main")
    print("new main", s, d.get("commit", {}).get("sha"))

if __name__ == "__main__":
    main()
