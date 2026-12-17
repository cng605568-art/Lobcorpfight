#!/usr/bin/env python3
"""Squeeze your own art and audio down to what the game ships.

Put files you made, or have permission to use, in a local folder laid out like this:

    raw/
      sprites/<sprite-id>/<clip>.gif      (gif, webp, apng or a folder of png frames)
      audio/<name>.wav                    (wav, flac, ogg, m4a or mp3)

then run:

    pip install pillow
    python scripts/prep-assets.py raw

Sprites become animated WebP in public/sprites, at most 320 px tall and 300 KB each.
Audio becomes mp3 in public/audio, 96 kbps for effects and 128 kbps for anything over 10 seconds.
The script stops with an error if /public would end up over 15 MB. It never downloads anything.

Needs ffmpeg on your PATH for the audio half.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

try:
    from PIL import Image, ImageSequence
except ImportError:
    sys.exit("Pillow is missing. Run: pip install pillow")

ROOT = Path(__file__).resolve().parents[1]
SPRITE_TYPES = {".gif", ".webp", ".png", ".apng"}
AUDIO_TYPES = {".wav", ".flac", ".ogg", ".m4a", ".mp3", ".aif", ".aiff"}
ONCE = {"attack", "special", "dead"}  # these clips play a single time, the rest loop
FRAME_MS = 80  # used when a source has no timing of its own


def kb(n: int) -> str:
    return f"{n / 1024:.0f} KB"


def read_frames(src: Path) -> tuple[list[Image.Image], list[int]]:
    if src.is_dir():
        files = sorted(p for p in src.iterdir() if p.suffix.lower() == ".png")
        if not files:
            raise ValueError("folder has no png frames")
        frames = []
        for p in files:
            with Image.open(p) as im:
                frames.append(im.convert("RGBA"))
        return frames, [FRAME_MS] * len(frames)
    with Image.open(src) as im:
        frames, times = [], []
        for fr in ImageSequence.Iterator(im):
            frames.append(fr.convert("RGBA"))
            ms = int(fr.info.get("duration") or 0)
            times.append(ms if ms > 10 else 100)  # browsers treat 10 ms and under as 100 ms
    return frames, times


def thin(frames: list, times: list[int]) -> tuple[list, list[int]]:
    """Drops every other frame and gives its time to the one before, so speed is unchanged."""
    out_f, out_t = [], []
    for i in range(0, len(frames), 2):
        out_f.append(frames[i])
        out_t.append(times[i] + (times[i + 1] if i + 1 < len(times) else 0))
    return out_f, out_t


def make_sprite(src: Path, dst: Path, max_h: int, max_bytes: int) -> tuple[int, int, int, str]:
    frames, times = read_frames(src)
    w, h = frames[0].size
    if h > max_h:
        w, h = max(1, round(w * max_h / h)), max_h
        frames = [f.resize((w, h), Image.LANCZOS) for f in frames]
    dst.parent.mkdir(parents=True, exist_ok=True)
    loop, note = (1 if dst.stem in ONCE else 0), ""
    while True:
        for quality in (84, 72, 60, 48, 36):
            frames[0].save(dst, "WEBP", save_all=True, append_images=frames[1:], duration=times, loop=loop, quality=quality, alpha_quality=max(60, quality), method=4, minimize_size=True)
            size = dst.stat().st_size
            if size <= max_bytes:
                return size, w, h, note
        if len(frames) <= 6:
            dst.unlink()
            raise ValueError(f"still {kb(size)} at the lowest quality, shorten or simplify it")
        frames, times = thin(frames, times)
        note = f", thinned to {len(frames)} frames"


def length_of(src: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(src)], capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        raise ValueError("ffprobe could not read it") from None


def make_audio(src: Path, dst: Path) -> tuple[int, int]:
    rate = 128 if length_of(src) > 10 else 96
    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp = dst.with_name(dst.stem + ".part.mp3")  # lets an mp3 be its own source
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(src), "-vn", "-map_metadata", "-1", "-ar", "44100", "-b:a", f"{rate}k", str(tmp)], capture_output=True, text=True)
    if r.returncode:
        tmp.unlink(missing_ok=True)
        raise ValueError(r.stderr.strip().splitlines()[-1] if r.stderr.strip() else "ffmpeg failed")
    tmp.replace(dst)
    return dst.stat().st_size, rate


def main() -> int:
    ap = argparse.ArgumentParser(description="Compress local sprites and audio into /public.")
    ap.add_argument("source", type=Path, help="folder holding sprites/ and audio/")
    ap.add_argument("--out", type=Path, default=ROOT / "public")
    ap.add_argument("--max-height", type=int, default=320)
    ap.add_argument("--max-kb", type=int, default=300, help="limit for each sprite")
    ap.add_argument("--max-mb", type=float, default=15, help="limit for everything in the output folder")
    a = ap.parse_args()
    if not a.source.is_dir():
        return print(f"No folder at {a.source}") or 2

    failed: list[str] = []
    sizes: dict[str, dict[str, int]] = {}
    for folder in sorted(p for p in (a.source / "sprites").glob("*") if p.is_dir()):
        for src in sorted(folder.iterdir()):
            if not (src.is_dir() or src.suffix.lower() in SPRITE_TYPES):
                continue
            try:
                size, w, h, note = make_sprite(src, a.out / "sprites" / folder.name / f"{src.stem}.webp", a.max_height, a.max_kb * 1024)
                sizes.setdefault(folder.name, {"w": w, "h": h})
                if (w, h) != tuple(sizes[folder.name].values()):
                    note += f"  (warning: {w}x{h}, but other clips here are {sizes[folder.name]['w']}x{sizes[folder.name]['h']}, so it will jump)"
                print(f"  {folder.name}/{src.stem}.webp  {w}x{h}  {kb(size)}{note}")
            except Exception as e:  # one bad file should not stop the rest
                failed.append(f"{src}: {e}")

    audio = [p for p in sorted((a.source / "audio").glob("*")) if p.suffix.lower() in AUDIO_TYPES]
    if audio and not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
        failed.append("audio skipped: ffmpeg is not installed")
        audio = []
    for src in audio:
        try:
            size, rate = make_audio(src, a.out / "audio" / f"{src.stem}.mp3")
            print(f"  audio/{src.stem}.mp3  {rate} kbps  {kb(size)}")
        except Exception as e:
            failed.append(f"{src}: {e}")

    total = sum(p.stat().st_size for p in a.out.rglob("*") if p.is_file())
    print(f"\n{a.out} is now {total / 1048576:.1f} MB of {a.max_mb:g} MB")
    if sizes:
        print("Sprite sizes for src/data/sprites.json:\n" + json.dumps(sizes, indent=2))
    for f in failed:
        print(f"FAILED  {f}", file=sys.stderr)
    if total > a.max_mb * 1048576:
        print("Over the limit. Remove something before you deploy.", file=sys.stderr)
        return 1
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
