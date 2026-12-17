#!/usr/bin/env python3
"""Import locally optimized Abnormality animations from the public Lobotomy Corporation Wiki.

Only downloads media explicitly mapped below or a close, title-matched file result.
Original GIFs are converted to animated WebP (max 320px high, <300 KB each).
Missing source animations are skipped so the game's existing sprite assets remain
available as fallbacks. No audio is downloaded or modified.
"""
from __future__ import annotations

import io
from functools import lru_cache
import json
import re
import sys
import time
from pathlib import Path
from urllib.parse import quote

import requests
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parents[1]
SPRITES = ROOT / "public" / "sprites"
SIZES_FILE = ROOT / "src" / "data" / "sprites.json"
CLIPS_FILE = ROOT / "src" / "data" / "clips.json"
API = "https://lobotomycorporation.wiki.gg/api.php"
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "LobcorpfightFanProjectSpriteImporter/1.0 (non-commercial fan project)"})
MAX_BYTES = 300 * 1024
MAX_HEIGHT = 320

# Public wiki file titles. Unlisted clips are deliberately left as the repository's
# existing local sprites/procedural fallback.
ASSETS = {
    "clasp": {
        "idle": "Punishing Bird Idle Sprite Animation.gif",
    },
    "ten-past": {
        "idle": "Scorched Girl Idle Sprite Animation.gif",
    },
    "no-such-address": {
        "idle": "The Funeral of the Dead Butterflies Idle Animation.gif",
        "walk": "The Funeral of the Dead Butterflies Walking Animation.gif",
        "dead": "The Funeral of the Dead Butterflies Defeat Animation.gif",
    },
    "spare-key": {
        "idle": "Big and Will be Bad Wolf Breaching Idle Sprite Animation.gif",
        "walk": "Bad Wolf-Move.gif",
        "attack": "Bad Wolf-Attack bite.gif",
        "dead": "Bad Wolf-Dead.gif",
    },
    "last-slide": {
        "idle": "The Queen of Hatred Idle Animation.gif",
        "walk": "The Queen of Hatred Breaching Moving Animation.gif",
        "attack": "The Queen of Hatred Attack 1 Animation.gif",
        "dead": "The Queen of Hatred Defeat Animation.gif",
    },
    "last-slide-hot": {
        "idle": "The Queen of Hatred Hysteric Idle Animation.gif",
        "walk": "The Queen of Hatred Breaching Moving Animation.gif",
        "attack": "The Queen of Hatred Breaching Attack Animation.gif",
        "dead": "The Queen of Hatred Breaching Defeat Animation.gif",
    },
    "lullaby-box": {
        "idle": "Big Bird Idle Animation.gif",
        "walk": "Big Bird Moving Animation.gif",
        "attack": "Big Bird Attack Animation.gif",
        "dead": "Big Bird Defeat Animation.gif",
    },
    "running-fare": {
        "idle": "Judgement Bird Idle Animation.gif",
        "walk": "Judgement Bird Moving Animation.gif",
        "attack": "Judgement Bird Attack Animation.gif",
        "dead": "Judgement Bird Kill Animation.gif",
    },
    "overpacked-1": {
        "idle": "Mountain of Smiling Bodies Idle Sprite Animation.gif",
        "walk": "Mountain of Smiling Bodies Stage 1 Breaching Idle Sprite Animation.gif",
    },
    "overpacked-2": {
        "idle": "Mountain of Smiling Bodies Idle Sprite Animation.gif",
        "walk": "Mountain of Smiling Bodies Stage 1 Breaching Idle Sprite Animation.gif",
    },
    "overpacked-3": {
        "idle": "Mountain of Smiling Bodies Idle Sprite Animation.gif",
        "walk": "Mountain of Smiling Bodies Stage 1 Breaching Idle Sprite Animation.gif",
    },
    "dead-air": {
        "idle": "Blue Star Idle Sprite Animation.gif",
        "walk": "Blue Star Breaching Idle Sprite Animation.gif",
        "attack": "Blue Star skeleton-Cating attack.gif",
        "dead": "Blue Star skeleton-Dead 1.gif",
    },
    "second-chair": {
        "idle": "Nothing There Idle Sprite Animation.gif",
    },
    "second-chair-open": {
        "idle": "Nothing There Breaching Idle Sprite Animation.gif",
    },
}
# The existing local assets for the remaining two roster entries are intentionally
# retained; no weapon-bearing character artwork is fetched by this importer.

def api(params: dict) -> dict:
    response = SESSION.get(API, params={**params, "format": "json"}, timeout=(5, 15))
    response.raise_for_status()
    data = response.json()
    if "error" in data:
        raise RuntimeError(data["error"])
    return data

@lru_cache(maxsize=None)
def image_url(title: str) -> tuple[str, str] | None:
    data = api({"action": "query", "titles": "File:" + title, "prop": "imageinfo", "iiprop": "url"})
    pages = data.get("query", {}).get("pages", {})
    for page in pages.values():
        infos = page.get("imageinfo") or []
        if infos:
            return infos[0]["url"], page.get("title", "File:" + title)
    return None

@lru_cache(maxsize=None)
def search_image(query: str) -> tuple[str, str] | None:
    # Search only the wiki's File namespace and require the character name in the title.
    data = api({"action": "query", "list": "search", "srnamespace": 6,
                "srsearch": 'intitle:"' + query + '"', "srlimit": 20})
    q = re.sub(r"[^a-z0-9]+", " ", query.lower()).strip()
    for hit in data.get("query", {}).get("search", []):
        title = hit.get("title", "").removeprefix("File:")
        normalized = re.sub(r"[^a-z0-9]+", " ", title.lower()).strip()
        if q in normalized and title.lower().endswith((".gif", ".png", ".webp")):
            found = image_url(title)
            if found:
                return found
    return None

def resolve(title: str) -> tuple[str, str] | None:
    result = image_url(title)
    if result:
        return result
    # A title search is used only for the three roster names whose exact animation
    # filename may differ from the wiki's current naming.
    if title in {
        "Punishing Bird Idle Sprite Animation.gif",
        "Scorched Girl Idle Sprite Animation.gif",
        "Nothing There Idle Sprite Animation.gif",
        "Nothing There Breaching Idle Sprite Animation.gif",
    }:
        query = title.split(" Idle ")[0].split(" Breaching ")[0]
        return search_image(query)
    return None

def frame_set(source: bytes) -> tuple[list[Image.Image], list[int]]:
    image = Image.open(io.BytesIO(source))
    frames: list[Image.Image] = []
    durations: list[int] = []
    for frame in ImageSequence.Iterator(image):
        rgba = frame.convert("RGBA")
        if rgba.height > MAX_HEIGHT:
            width = max(1, round(rgba.width * MAX_HEIGHT / rgba.height))
            rgba = rgba.resize((width, MAX_HEIGHT), Image.Resampling.LANCZOS)
        frames.append(rgba.copy())
        durations.append(max(20, int(frame.info.get("duration", image.info.get("duration", 100)))))
    if not frames:
        raise ValueError("Source animation contained no frames")
    return frames, durations

def webp_bytes(frames: list[Image.Image], durations: list[int], animated: bool) -> bytes:
    if not animated:
        frames = frames[:1]
        durations = [100]
    # Reduce very long loops while preserving the total timing of skipped frames.
    if len(frames) > 60:
        stride = (len(frames) + 59) // 60
        compact_frames, compact_durations = [], []
        for start in range(0, len(frames), stride):
            compact_frames.append(frames[start])
            compact_durations.append(sum(durations[start:start + stride]))
        frames, durations = compact_frames, compact_durations

    for max_h, quality in ((320, 72), (288, 62), (256, 52), (224, 42), (192, 34)):
        resized = []
        for frame in frames:
            if frame.height > max_h:
                w = max(1, round(frame.width * max_h / frame.height))
                frame = frame.resize((w, max_h), Image.Resampling.LANCZOS)
            resized.append(frame)
        buf = io.BytesIO()
        resized[0].save(
            buf, format="WEBP", save_all=animated and len(resized) > 1,
            append_images=resized[1:] if animated else [],
            duration=durations if animated else 100, loop=0, quality=quality,
            method=6, lossless=False, exact=True,
        )
        payload = buf.getvalue()
        if len(payload) <= MAX_BYTES:
            return payload
    raise ValueError(f"Could not compress animation below {MAX_BYTES} bytes")

def import_one(sprite: str, clip: str, title: str):
    """Resolve, download and optimize one clip; safe to run concurrently."""
    resolved = resolve(title)
    if not resolved:
        return sprite, clip, None, f"{sprite}/{clip}: wiki file not found ({title})"
    url, canonical_title = resolved
    response = SESSION.get(url, timeout=(8, 120))
    response.raise_for_status()
    frames, durations = frame_set(response.content)
    duration_ms = sum(durations)
    payload = webp_bytes(frames, durations, True)
    out_dir = SPRITES / sprite
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / (clip + ".webp")).write_bytes(payload)
    if clip == "idle":
        still = webp_bytes(frames, durations, False)
        (out_dir / "still.webp").write_bytes(still)
    metadata = {
        "file": canonical_title,
        "source_page": "https://lobotomycorporation.wiki.gg/wiki/" + quote(canonical_title.replace(" ", "_")),
        "width": frames[0].width,
        "height": frames[0].height,
        "frames": len(frames),
        "duration_ms": duration_ms,
        "webp_bytes": len(payload),
    }
    print(f"OK {sprite}/{clip}: {canonical_title} -> {len(payload)} bytes, {len(frames)} frames, {duration_ms} ms", flush=True)
    return sprite, clip, (metadata, frames[0].width, frames[0].height), None

def main() -> int:
    import argparse
    from concurrent.futures import ThreadPoolExecutor, as_completed

    parser = argparse.ArgumentParser()
    parser.add_argument("--batch-index", type=int, required=True,
                        help="Zero-based batch number; each batch is committed separately.")
    parser.add_argument("--batch-size", type=int, default=6)
    args = parser.parse_args()
    if args.batch_index < 0 or args.batch_size < 1:
        parser.error("batch-index must be non-negative and batch-size must be positive")

    sizes = json.loads(SIZES_FILE.read_text(encoding="utf-8"))
    clips = json.loads(CLIPS_FILE.read_text(encoding="utf-8"))
    tasks = [(sprite, clip, title) for sprite, entries in ASSETS.items()
             for clip, title in entries.items()]
    start = args.batch_index * args.batch_size
    end = min(start + args.batch_size, len(tasks))
    batch_tasks = tasks[start:end]
    if not batch_tasks:
        print(f"Batch {args.batch_index + 1}: no tasks in this batch.")
        return 0

    print(f"Batch {args.batch_index + 1}: processing tasks {start + 1}-{end} of {len(tasks)}.", flush=True)
    imported = 0
    skipped = []
    # Keep a small worker pool to limit load on the wiki and runner.
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(import_one, *task) for task in batch_tasks]
        for future in as_completed(futures):
            try:
                sprite, clip, result, error = future.result()
                if error:
                    skipped.append(error)
                    continue
                metadata, width, height = result
                sizes.setdefault(sprite, {}).setdefault("wiki_import", {})[clip] = metadata
                if clip == "idle":
                    sizes.setdefault(sprite, {})["w"] = width
                    sizes[sprite]["h"] = height
                    sizes[sprite]["path"] = f"/sprites/{sprite}"
                    sizes[sprite].setdefault("files", {}).update({
                        "idle": f"/sprites/{sprite}/idle.webp",
                        "still": f"/sprites/{sprite}/still.webp",
                    })
                clips.setdefault(sprite, {}).setdefault("_files", {})[clip] = f"/sprites/{sprite}/{clip}.webp"
                imported += 1
            except Exception as exc:
                skipped.append(f"{type(exc).__name__}: {exc}")
    SIZES_FILE.write_text(json.dumps(sizes, indent=2, ensure_ascii=False) + "\\n", encoding="utf-8")
    CLIPS_FILE.write_text(json.dumps(clips, indent=2, ensure_ascii=False) + "\\n", encoding="utf-8")
    print(f"\\nImported {imported} animations.")
    if skipped:
        print("Skipped (existing sprite/procedural fallback remains):")
        for item in skipped:
            print(" - " + item)
    return 0 if imported else 1

if __name__ == "__main__":
    raise SystemExit(main())
