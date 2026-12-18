#!/usr/bin/env python3
"""Find and import Abnormality animations from the public Lobotomy Corporation Wiki.

Runs in GitHub Actions (see .github/workflows/wiki-sprites.yml), because it needs to
reach lobotomycorporation.wiki.gg. Two modes:

    python scripts/wiki-sprites.py discover
        Lists every wiki file whose title names one of the roster's Abnormalities,
        downloads the animations and writes numbered preview sheets plus an index to
        tools/wiki-preview/. Use it to choose files for the import map below.

    python scripts/wiki-sprites.py import
        Downloads the files named in IMPORT, converts them to animated WebP in
        public/sprites/<form>/<clip>.webp and records each clip's display size and
        foot anchor in src/data/sprites.json, so the stage shows every clip at its
        real size instead of stretching it into one box.

Free, non-commercial fan project. All artwork belongs to Project Moon.
"""
from __future__ import annotations

import io
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

import requests
from PIL import Image, ImageDraw, ImageFont, ImageSequence

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = ROOT / "tools" / "wiki-preview"
API = "https://lobotomycorporation.wiki.gg/api.php"
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "LobcorpfightFanProjectSpriteImporter/2.0 (non-commercial fan project; github.com/cng605568-art/lobcorpfight)"})

# Wiki page titles and file-title prefixes for each sprite folder.
ROSTER = {
    "clasp": (["Punishing Bird"], ["Punishing Bird", "PunishingBird"]),
    "ten-past": (["Scorched Girl"], ["Scorched Girl", "ScorchedGirl"]),
    "ferrule": (["Der Freischütz"], ["Der Freischütz", "Der Freischutz", "Freischütz", "Freischutz", "DerFreischutz", "DerFreischütz"]),
    "no-such-address": (["The Funeral of the Dead Butterflies"], ["The Funeral of the Dead Butterflies", "Funeral of the Dead Butterflies", "Funeral", "TheFuneral"]),
    "padlock-nine": (["Little Red Riding Hooded Mercenary"], ["Little Red Riding Hooded Mercenary", "Little Red", "LittleRed", "Red Riding", "Red Hood"]),
    "spare-key": (["Big and Will be Bad Wolf"], ["Big and Will be Bad Wolf", "Big and Will Be Bad Wolf", "Bad Wolf", "BadWolf", "BigAndWillBeBadWolf"]),
    "last-slide": (["The Queen of Hatred"], ["The Queen of Hatred", "Queen of Hatred", "QueenOfHatred", "TheQueenOfHatred", "Magical Girl"]),
    "lullaby-box": (["Big Bird"], ["Big Bird", "BigBird"]),
    "running-fare": (["Judgement Bird"], ["Judgement Bird", "Judgment Bird", "JudgementBird", "JudgmentBird"]),
    "overpacked": (["Mountain of Smiling Bodies"], ["Mountain of Smiling Bodies", "MountainOfSmilingBodies", "Mountain"]),
    "second-chair": (["Nothing There"], ["Nothing There", "NothingThere"]),
    "dead-air": (["Blue Star"], ["Blue Star", "BlueStar"]),
    "stray-mitten": (["Clerk", "Employee"], ["Clerk", "Employee"]),
}
SKIP = re.compile(r"portrait|ego|icon|risk|logo|badge|containment[_ ]unit|gift|suit|weapon|result|details", re.I)
ANIM_WORD = re.compile(r"sprite|anim|idle|move|moving|walk|attack|dead|death|defeat|kill|breach|escape|form|stage|skill|special|cast|howl|shoot|shot|gun|bullet|explo|sing|eye", re.I)


def api(params: dict) -> dict:
    for attempt in range(4):
        try:
            r = SESSION.get(API, params={**params, "format": "json", "formatversion": 2}, timeout=(8, 40))
            r.raise_for_status()
            data = r.json()
            if "error" in data:
                raise RuntimeError(data["error"])
            return data
        except (requests.RequestException, ValueError):
            if attempt == 3:
                raise
            time.sleep(2 + attempt * 3)
    raise AssertionError


def api_all(params: dict, key: str) -> list:
    out, cont = [], {}
    while True:
        data = api({**params, **cont})
        out += data.get("query", {}).get(key, [])
        if "continue" not in data:
            return out
        cont = data["continue"]


def titles_for(pages: list[str], prefixes: list[str]) -> set[str]:
    found: set[str] = set()
    for p in prefixes:
        for img in api_all({"action": "query", "list": "allimages", "aiprefix": p, "ailimit": "max"}, "allimages"):
            found.add(img["name"].replace("_", " "))
        for hit in api_all({"action": "query", "list": "search", "srnamespace": 6, "srsearch": f'intitle:"{p}"', "srlimit": "max"}, "search"):
            found.add(hit["title"].removeprefix("File:"))
    for page in pages:
        data = api({"action": "query", "titles": page, "prop": "images", "imlimit": "max", "redirects": 1})
        for pg in data.get("query", {}).get("pages", []):
            for img in pg.get("images", []):
                found.add(img["title"].removeprefix("File:"))
    return found


def image_info(titles: list[str]) -> dict[str, dict]:
    info = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        data = api({"action": "query", "titles": "|".join("File:" + t for t in chunk), "prop": "imageinfo", "iiprop": "url|size|mime"})
        norm = {n["to"]: n["from"] for n in data.get("query", {}).get("normalized", [])}
        for pg in data.get("query", {}).get("pages", []):
            ii = (pg.get("imageinfo") or [None])[0]
            if ii:
                t = pg["title"].removeprefix("File:")
                info[t] = {"url": ii["url"], "w": ii.get("width"), "h": ii.get("height"), "bytes": ii.get("size"), "mime": ii.get("mime")}
    return info


def download(url: str) -> bytes:
    for attempt in range(3):
        try:
            r = SESSION.get(url, timeout=(8, 120))
            r.raise_for_status()
            return r.content
        except requests.RequestException:
            if attempt == 2:
                raise
            time.sleep(3)
    raise AssertionError


def read_frames(data: bytes) -> tuple[list[Image.Image], list[int]]:
    im = Image.open(io.BytesIO(data))
    frames, times = [], []
    for fr in ImageSequence.Iterator(im):
        frames.append(fr.convert("RGBA"))
        ms = int(fr.info.get("duration", im.info.get("duration", 100)) or 0)
        times.append(ms if ms > 10 else 100)  # browsers treat 10 ms and under as 100 ms
    if not frames:
        raise ValueError("no frames")
    return frames, times


def union_bbox(frames: list[Image.Image]) -> tuple[int, int, int, int] | None:
    box = None
    for f in frames:
        b = f.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
        if b:
            box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    return box


def font(size: int):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default(size=size)


# ------------------------------------------------------------------ discover
def discover() -> int:
    PREVIEW.mkdir(parents=True, exist_ok=True)
    index: dict[str, list[dict]] = {}
    other: dict[str, list[str]] = {}
    f12, f14 = font(12), font(15)
    for key, (pages, prefixes) in ROSTER.items():
        titles = sorted(titles_for(pages, prefixes))
        keep = [t for t in titles if t.lower().endswith((".gif", ".png", ".webp")) and not SKIP.search(t)
                and (t.lower().endswith(".gif") or ANIM_WORD.search(t))]
        other[key] = [t for t in titles if t not in keep]
        info = image_info(keep)
        rows = []

        def fetch(t):
            meta = info.get(t)
            if not meta or (meta.get("bytes") or 0) > 25_000_000:
                return t, None, "missing or too large"
            try:
                frames, times = read_frames(download(meta["url"]))
                return t, (frames, times), None
            except Exception as e:  # one bad file should not stop the rest
                return t, None, f"{type(e).__name__}: {e}"

        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(fetch, keep))
        tiles = []
        for t, got, err in results:
            if not got:
                print(f"  skip {key}: {t} ({err})", flush=True)
                continue
            frames, times = got
            n = len(rows) + 1
            ub, fb = union_bbox(frames), union_bbox(frames[:1])
            rows.append({"n": n, "title": t, "w": frames[0].width, "h": frames[0].height, "frames": len(frames),
                         "ms": sum(times), "bytes": info[t].get("bytes"), "bbox_all": ub, "bbox_first": fb,
                         "page": "https://lobotomycorporation.wiki.gg/wiki/" + quote(("File:" + t).replace(" ", "_"))})
            tiles.append((n, t, frames, times))
        index[key] = rows
        # Numbered sheet: first, middle and last frame of each file, on a grey ground.
        cell, cols = 112, 3
        tw, th = cell * 3 + 16, cell + 44
        for page in range(0, max(1, len(tiles)), 24):
            chunk = tiles[page:page + 24]
            if not chunk:
                break
            rows_n = (len(chunk) + cols - 1) // cols
            sheet = Image.new("RGB", (cols * tw, 30 + rows_n * th), (34, 36, 40))
            d = ImageDraw.Draw(sheet)
            d.text((6, 6), f"{key}  (files {chunk[0][0]}-{chunk[-1][0]})", fill=(255, 220, 120), font=f14)
            for i, (n, t, frames, times) in enumerate(chunk):
                x, y = (i % cols) * tw, 30 + (i // cols) * th
                for j, fr in enumerate((frames[0], frames[len(frames) // 2], frames[-1])):
                    th_ = fr.copy()
                    th_.thumbnail((cell - 6, cell - 6))
                    bg = Image.new("RGBA", (cell - 4, cell - 4), (78, 82, 92, 255))
                    bg.alpha_composite(th_, ((cell - 4 - th_.width) // 2, (cell - 4 - th_.height) // 2))
                    sheet.paste(bg.convert("RGB"), (x + 4 + j * cell, y + 2))
                d.text((x + 6, y + cell + 1), f"#{n}  {frames[0].width}x{frames[0].height}  {len(frames)}f  {sum(times)}ms", fill=(150, 230, 160), font=f12)
                d.text((x + 6, y + cell + 17), t[:52], fill=(225, 225, 225), font=f12)
            sheet.save(PREVIEW / f"{key}-{page // 24 + 1}.png")
        print(f"{key}: {len(titles)} titles, {len(rows)} previewed", flush=True)
    (PREVIEW / "index.json").write_text(json.dumps({"files": index, "not_previewed": other}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return 0


# -------------------------------------------------------------------- import
def main() -> int:
    mode = sys.argv[1] if len(sys.argv) > 1 else "import"
    if mode == "discover":
        return discover()
    if mode == "import":
        return run_import()
    print(f"Unknown mode {mode!r}; use discover or import")
    return 2


def run_import() -> int:
    raise SystemExit("import mode is not written yet")


if __name__ == "__main__":
    raise SystemExit(main())
