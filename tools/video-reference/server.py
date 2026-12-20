#!/usr/bin/env python3
"""video-reference server: local-only web UI.
Run: python3 server.py [--port 8000], open http://127.0.0.1:8000
Paste a Facebook/TikTok/YouTube link; it downloads (download.py),
watches it at up to 60 fps (watch.py), and shows the video,
contact sheet, peak-motion frames, and physics notes.
Binds to 127.0.0.1 only. No platform login, no cloud storage.
"""
import argparse, json, subprocess, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, unquote

ROOT = Path(__file__).resolve().parent
DL = ROOT / "downloads"
PAGE = """<!doctype html><html><head><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>Video Reference</title>
<style>body{font-family:system-ui,sans-serif;max-width:900px;margin:2em auto;padding:0 1em}
input{width:70%;padding:.6em}button{padding:.6em 1em}pre{background:#111;color:#eee;padding:1em;overflow:auto}
img{max-width:100%}.card{border:1px solid #ccc;padding:1em;margin:1em 0}</style></head>
<body><h1>Video Reference</h1>
<p>Paste a Facebook, TikTok, or YouTube link. Public videos only, one at a time.
Only download videos you have a right to study.</p>
<input id=u placeholder="https://... video link">
<button onclick="go()">Download + Watch</button>
<pre id=log>Ready. Your library is below.</pre><div id=lib></div>
<script>
async function go(){const url=document.getElementById('u').value.trim();
document.getElementById('log').textContent='Working... (can take a minute)';
const r=await fetch('/api/download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url})});
const j=await r.json();document.getElementById('log').textContent=j.log||JSON.stringify(j);load();}
async function load(){const r=await fetch('/api/library');const items=await r.json();
document.getElementById('lib').innerHTML=items.map(it=>`<div class=card><h3>${it.title||it.id} <small>(${it.platform})</small></h3>
<video controls width=100% src="/downloads/${it.platform}/${it.id}/video.mp4"></video>
<p><a href="/downloads/${it.platform}/${it.id}/watch/contact.jpg">Contact sheet</a> |
<a href="/downloads/${it.platform}/${it.id}/watch/peaks.jpg">Peak-motion frames</a> |
<a href="/downloads/${it.platform}/${it.id}/watch/physics_notes.md">Physics notes</a></p>
<img src="/downloads/${it.platform}/${it.id}/watch/contact.jpg"></div>`).join('')||'<p>No videos yet.</p>';}
load();
</script></body></html>"""

class H(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass
    def do_GET(self):
        if self.path == "/":
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(PAGE.encode())
            return
        if self.path == "/api/library":
            items = []
            if DL.exists():
                for info in sorted(DL.glob("*/*/info.json")):
                    try:
                        d = json.loads(info.read_text())
                    except Exception:
                        d = {}
                    items.append({"platform": info.parent.parent.name, "id": info.parent.name, "title": d.get("title")})
            self._json(items)
            return
        p = (ROOT / unquote(urlparse(self.path).path.lstrip("/"))).resolve()
        if str(p).startswith(str(ROOT)) and p.is_file():
            return super().do_GET()
        self.send_error(404)
    def do_POST(self):
        if self.path != "/api/download":
            self.send_error(404)
            return
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0) or 0)))
        url = (body.get("url") or "").strip()
        log = []
        def run(args):
            r = subprocess.run([sys.executable, *args], capture_output=True, text=True, timeout=1800)
            log.append(r.stdout + r.stderr)
            return r
        r = run([str(ROOT / "download.py"), url, "--out", str(DL)])
        if r.returncode == 0:
            saved = [l for l in r.stdout.splitlines() if l.startswith("saved:")]
            if saved:
                video = saved[0].split("saved: ", 1)[1].rsplit(" (", 1)[0]
                w = run([str(ROOT / "watch.py"), video])
                if w.returncode != 0:
                    log.append("watch failed (video still saved)")
        self._json({"ok": r.returncode == 0, "log": "\n".join(log)[-4000:]})
    def _json(self, obj):
        data = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8000)
    args = ap.parse_args()
    print(f"Video Reference UI: http://127.0.0.1:{args.port}  (local only)")
    ThreadingHTTPServer(("127.0.0.1", args.port), H).serve_forever()
