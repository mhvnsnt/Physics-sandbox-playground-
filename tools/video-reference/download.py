#!/usr/bin/env python3
"""
video-reference / download.py
Own implementation, not a copy of any downloader site.

Paste a link -> get the video file, for physics / animation reference.
Supported: Facebook (facebook.com, fb.watch, fb.com),
TikTok (tiktok.com, vm.tiktok.com), YouTube (youtube.com, youtu.be).

How it works (the same UX pattern as the public Facebook downloaders,
rebuilt from scratch on open tools):
  1. validate the host, reject everything else, reject playlists
  2. yt-dlp resolves the public video and picks a single mp4 file
  3. metadata is saved next to the video as info.json
  4. watch.py then turns that video into frames + motion notes

Hard limits, by design:
  - Public videos only. No login, no cookies, no paywall bypass,
    no private / age-gated / DRM content. If yt-dlp says it needs
    sign-in, that download fails here and is reported as such.
  - One video per call, never a playlist, never a whole channel.
  - Only use videos you have a right to download / study
    (your own videos, public reference clips, licensed material).
    Respect the platform's terms and the creator's rights.

Usage:
  python3 download.py <url> [--out DIR] [--quality hd|sd] [--info-only]
  python3 download.py --list   # show supported hosts

Requires: yt-dlp (pip install yt-dlp), ffmpeg (for watch.py, not here).
"""
import argparse, json, re, shutil, subprocess, sys
from pathlib import Path
from urllib.parse import urlparse

def ytdlp_cmd():
    """yt-dlp may live in ~/.local/bin (pip --user) rather than PATH."""
    for cand in (shutil.which("yt-dlp"), str(Path.home() / ".local" / "bin" / "yt-dlp")):
        if cand and Path(cand).exists():
            return [cand]
    return [sys.executable, "-m", "yt_dlp"]

HOSTS = {
    "facebook.com": "facebook", "www.facebook.com": "facebook",
    "fb.com": "facebook", "www.fb.com": "facebook",
    "fb.watch": "facebook", "m.facebook.com": "facebook",
    "tiktok.com": "tiktok", "www.tiktok.com": "tiktok",
    "vm.tiktok.com": "tiktok",
    "youtube.com": "youtube", "www.youtube.com": "youtube",
    "youtu.be": "youtube", "m.youtube.com": "youtube",
}

def platform_for(url: str):
    try:
        host = urlparse(url).netloc.lower().split(":")[0]
    except Exception:
        return None
    return HOSTS.get(host)

def slug(text: str) -> str:
    text = re.sub(r"[^A-Za-z0-9._-]+", "_", text or "video")[:80]
    return text.strip("._") or "video"

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    return r

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("url", nargs="?")
    ap.add_argument("--out", default="downloads")
    ap.add_argument("--quality", choices=["hd", "sd"], default="hd")
    ap.add_argument("--info-only", action="store_true")
    ap.add_argument("--list", action="store_true")
    args = ap.parse_args()

    if args.list:
        print("Supported: " + ", ".join(sorted(set(HOSTS.values()))))
        print("Hosts: " + ", ".join(sorted(HOSTS)))
        return 0
    if not args.url:
        ap.error("a video URL is required")

    platform = platform_for(args.url)
    if not platform:
        print(f"ERROR: unsupported host for {args.url!r}", file=sys.stderr)
        print("Supported hosts: facebook.com, fb.watch, tiktok.com, youtube.com, youtu.be", file=sys.stderr)
        return 2

    out_root = Path(args.out)
    # 1. metadata first, so we know the id/title before downloading
    meta = run(ytdlp_cmd() + ["--no-playlist", "--no-warnings",
                "--dump-json", "--no-download", args.url])
    if meta.returncode != 0:
        print("ERROR: could not resolve this video (public-only, see README).", file=sys.stderr)
        print((meta.stderr or meta.stdout or "").strip()[-800:], file=sys.stderr)
        return 1
    try:
        info = json.loads(meta.stdout.strip().splitlines()[-1])
    except Exception as e:
        print(f"ERROR: could not parse video metadata: {e}", file=sys.stderr)
        return 1

    vid = slug(info.get("id") or "video")
    dest = out_root / platform / vid
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "info.json").write_text(json.dumps(info, indent=2, sort_keys=True))
    title = info.get("title") or vid
    print(f"platform={platform} id={vid} title={title!r}")
    print(f"duration={info.get('duration')} uploader={info.get('uploader')}")
    if args.info_only:
        print(f"info saved: {dest / 'info.json'}")
        return 0

    fmt = ("bestvideo[ext=mp4][height<=1080]+bestaudio[ext=m4a]/best[ext=mp4][height<=1080]/best"
           if args.quality == "hd" else
           "bestvideo[ext=mp4][height<=480]+bestaudio[ext=m4a]/best[ext=mp4][height<=480]/best")
    video = dest / "video.mp4"
    dl = run(ytdlp_cmd() + ["--no-playlist", "--no-warnings",
              "-f", fmt, "--merge-output-format", "mp4",
              "-o", str(video), args.url])
    if dl.returncode != 0 or not video.exists() or video.stat().st_size == 0:
        print("ERROR: download failed.", file=sys.stderr)
        print((dl.stderr or dl.stdout or "").strip()[-800:], file=sys.stderr)
        return 1
    print(f"saved: {video} ({video.stat().st_size} bytes)")
    print(f"next: python3 watch.py {video}  # frames at up to 60 fps + motion notes")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
