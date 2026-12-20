# Video Reference — own downloader + video watcher

Not a copy of facebooksave.com or any other downloader site. This is an
original tool built on the open tools yt-dlp and ffmpeg, with the same
user-facing pattern those sites use (paste a link, get a video file),
plus the part they don't have: a watcher that actually looks at the
video frame by frame.

## What it does

- **Download** — Facebook, TikTok, YouTube. One public video at a time.
  `python3 download.py <url> [--quality hd|sd] [--info-only]`
- **Watch** — turns a video into frames at its native fps, capped at
  60 fps (a 30 fps clip is not faked up to 60), plus per-frame motion,
  per-second motion, a contact sheet, peak-motion frames, and a
  physics-notes template for jiggle / squash-and-stretch / secondary
  motion.
  `python3 watch.py <video.mp4>`
- **Web UI (local only)** — paste a link in a browser page, get the
  video + sheets back. `python3 server.py`, then http://127.0.0.1:8000

## Send a link to Muse

When you send Muse a Facebook / TikTok / YouTube link in chat, Muse
should run download.py on it, then watch.py, then actually look at
contact.jpg / peaks.jpg and fill in physics_notes.md — that is the
"AI eyes" step. The frames are real frames from your video, at up to
60 real frames per second, not a text description of it.

Send videos about: MoCap / motion capture, jiggle physics, soft-body
physics, squash and stretch, secondary motion, cloth, hair, ragdoll,
impact and settling — and Muse will log the timestamps and what
lags / overshoots / settles, so the game can copy the timing.

## Limits (by design, not bugs)

- Public videos only. No login, no cookies, no paywall or DRM bypass.
  If a video needs sign-in, the download fails and says so.
- One video per call, never a playlist or channel.
- Only download videos you have a right to download and study
  (your own, public reference, licensed). Respect creators and
  platform terms.
- Downloaded videos live under `downloads/<platform>/<id>/` and are
  NOT committed to a repo — only this code is. Video files are
  usually too large for GitHub and often not yours to redistribute.

## Requirements

- Python 3, `pip install yt-dlp`, system `ffmpeg` + `ffprobe`
- Python packages: Pillow, numpy (for watch.py motion analysis)

## Files

- `download.py` — host validation + yt-dlp resolve + single mp4 + info.json
- `watch.py` — ffprobe + ffmpeg frames + motion.json/csv + contact.jpg + peaks.jpg + physics_notes.md
- `server.py` — local 127.0.0.1 web UI wrapping both
- `downloads/` — created on first download, gitignored by the repos it ships in
