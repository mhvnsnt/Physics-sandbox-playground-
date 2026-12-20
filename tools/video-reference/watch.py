#!/usr/bin/env python3
"""
video-reference / watch.py
The "actual eyes" part.

A video file alone does not let an AI (or a human scrubbing for
physics) see motion. This turns a downloaded reference video into
things that can actually be looked at, frame by frame, in real time:

  * probe: duration, native fps, resolution (ffprobe)
  * frames: extracted at the video's NATIVE fps, capped at 60 fps.
    A 30 fps clip is NOT faked up to 60 by duplicating frames;
    a 60 fps clip is kept at 60. That is what "watch in 60 Hz"
    honestly means here: up to 60 real frames per second.
  * motion: per-frame mean absolute difference between consecutive
    thumbnails, aggregated per second, with peak-motion seconds
    flagged. Jiggle / squash-and-stretch / secondary motion shows
    up as sustained, oscillating motion after the main movement
    stops -- look at the peaks, then at those frames.
  * contact sheets: a grid of sampled frames, plus a grid of the
    peak-motion frames, so a reader can eye-check the whole clip
    without playing it, and jump to exact timestamps.
  * physics_notes.md: a timestamped template to fill in while
    watching (what moves, what lags, what overshoots, what settles).

Usage:
  python3 watch.py <video.mp4> [--out DIR] [--thumb-width 320]
  python3 watch.py downloads/facebook/<id>/video.mp4

Outputs (next to the video, in <out>/ by default):
  probe.json, frames/frame_000001.jpg ..., motion.json, motion.csv,
  contact.jpg, peaks.jpg, physics_notes.md

Requires: ffmpeg + ffprobe, Pillow, numpy.
No network, no login, no platform code -- it works on any mp4.
"""
import argparse, csv, json, math, subprocess, sys
from pathlib import Path

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=1200)
    if r.returncode != 0:
        raise RuntimeError(f"{cmd[0]} failed: {(r.stderr or r.stdout)[-500:]}")
    return r.stdout

def probe(video: Path):
    out = run(["ffprobe", "-v", "quiet", "-print_format", "json",
               "-show_streams", "-show_format", str(video)])
    data = json.loads(out)
    stream = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), {})
    num, den = (stream.get("avg_frame_rate") or "0/1").split("/")
    fps = float(num) / float(den) if float(den) else 0.0
    return {
        "duration": float(data.get("format", {}).get("duration") or 0),
        "width": int(stream.get("width") or 0),
        "height": int(stream.get("height") or 0),
        "fps_native": round(fps, 3),
        "fps_used": round(min(fps, 60.0), 3) if fps else 0,
        "codec": stream.get("codec_name"),
    }

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--out", default=None)
    ap.add_argument("--thumb-width", type=int, default=320)
    args = ap.parse_args()
    video = Path(args.video)
    if not video.exists():
        print(f"ERROR: no such file: {video}", file=sys.stderr); return 2

    import numpy as np
    from PIL import Image

    out = Path(args.out) if args.out else video.parent / "watch"
    frames_dir = out / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)

    info = probe(video)
    fps_used = info["fps_used"] or 30.0
    print(f"video: {video}  {info['width']}x{info['height']}  "
          f"native {info['fps_native']} fps -> extracting at {fps_used} fps "
          f"({info['duration']:.2f}s)")
    run(["ffmpeg", "-y", "-v", "error", "-i", str(video),
         "-vf", f"fps={fps_used},scale={args.thumb_width}:-1",
         str(frames_dir / "frame_%06d.jpg")])

    frames = sorted(frames_dir.glob("frame_*.jpg"))
    if not frames:
        print("ERROR: ffmpeg extracted no frames", file=sys.stderr); return 1

    # Per-frame motion: mean absolute difference vs previous thumbnail.
    rows, prev = [], None
    for i, f in enumerate(frames):
        arr = np.asarray(Image.open(f).convert("L"), dtype=np.float32)
        diff = 0.0 if prev is None else float(np.mean(np.abs(arr - prev)))
        rows.append({"frame": i + 1, "time": round(i / fps_used, 3), "motion": round(diff, 3)})
        prev = arr
    info["frames_extracted"] = len(frames)
    info["frame_interval_s"] = round(1 / fps_used, 4)

    # Per-second aggregates + peaks (top 12 seconds by mean motion).
    per_sec = {}
    for r in rows:
        per_sec.setdefault(int(r["time"]), []).append(r["motion"])
    seconds = [{"second": s, "mean_motion": round(sum(v) / len(v), 3),
                "max_motion": round(max(v), 3)} for s, v in sorted(per_sec.items())]
    peaks = sorted(seconds, key=lambda d: d["mean_motion"], reverse=True)[:12]
    peak_seconds = sorted(d["second"] for d in peaks)

    (out / "probe.json").write_text(json.dumps({**info, "per_second": seconds}, indent=2))
    (out / "motion.json").write_text(json.dumps({"fps_used": fps_used, "frames": rows}, indent=2))
    with open(out / "motion.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["frame", "time", "motion"]); w.writeheader(); w.writerows(rows)

    def sheet(sample_frames, path, cols=6):
        if not sample_frames:
            return
        ims = [Image.open(f) for f in sample_frames]
        w, h = ims[0].size
        rows_n = math.ceil(len(ims) / cols)
        canvas = Image.new("RGB", (cols * w, rows_n * h), "black")
        for i, im in enumerate(ims):
            canvas.paste(im, ((i % cols) * w, (i // cols) * h))
        canvas.save(path)
        print(f"sheet: {path} ({len(ims)} frames)")

    # Contact sheet: one frame every ~0.5s, capped at 120 frames.
    step = max(1, int(fps_used * 0.5))
    sheet(frames[::step][:120], out / "contact.jpg")
    # Peak sheet: middle frame of each peak second.
    peak_frames = []
    for s in peak_seconds:
        idx = min(int((s + 0.5) * fps_used), len(frames) - 1)
        peak_frames.append(frames[idx])
    sheet(peak_frames, out / "peaks.jpg", cols=4)

    notes = ["# Physics watch notes", "",
             f"Source: {video}  |  {info['width']}x{info['height']}  |  "
             f"native {info['fps_native']} fps, watched at {fps_used} fps  |  "
             f"{info['duration']:.2f}s, {len(frames)} frames", "",
             "## Peak-motion seconds (start here for jiggle / secondary motion)",
             ""]
    for p in sorted(peaks, key=lambda d: d["second"]):
        notes.append(f"- {p['second']}s: mean motion {p['mean_motion']}, max {p['max_motion']}  -- what moves? what lags? what overshoots / settles?")
    notes += ["", "## Jiggle checklist (fill in while watching)",
              "- Primary mover and direction:",
              "- What lags behind it (hair, cloth, soft body, belly, chest)?",
              "- Overshoot / bounce count before it settles:",
              "- Squash on impact / stretch on fast move (frames?):",
              "- Does it settle to rest, or keep oscillating? At what rate?",
              "", "Frames: frames/  |  Motion data: motion.csv  |  Overview: contact.jpg  |  Peaks: peaks.jpg", ""]
    (out / "physics_notes.md").write_text("\n".join(notes))
    print(f"done: {len(frames)} frames in {frames_dir}")
    print(f"peak seconds: {peak_seconds}")
    print(f"notes: {out / 'physics_notes.md'}")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
