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
import math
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
SPRITES = ROOT / "public" / "sprites"
SIZES_FILE = ROOT / "src" / "data" / "sprites.json"
CLIPS_FILE = ROOT / "src" / "data" / "clips.json"
STRIPS = PREVIEW / "strips"
PUBLIC_LIMIT = 15 * 1024 * 1024
CLIP_CAP = 190 * 1024   # most clips land well under this; the total is checked at the end
FILE_MAX_H = 320
WORK_MAX = (700, 420)   # working resolution (w, h) after cropping
MIN_FRAME_MS = 40
MAX_FRAMES = 48
LOOPS = {"idle", "walk"}

# What each clip is made from. `file` is a wiki file title. `synth` animates that file
# in code (used where the wiki has no animation for the clip):
#   breathe / hover (idle), walk / hop (walk), lunge / lunge_big / recoil / cast / swell
#   (attack and special, peaking on the clip's first hit), collapse / sink (dead).
# Other keys: crop [x0,y0,x1,y1] in source pixels; near_color n keeps only pixels within
# n px of a coloured one (cuts a black branch away from a bird); trim [start_ms, end_ms];
# speed (dead clips); max_frames; first_frame (synth from frame 1 only); match (scale this clip so its
# first frame is as tall as the idle's first frame, for files drawn at another size).
# `tall` is the idle pose's height on stage (about 1.1 x the body height in fighters.ts).
# `flip` marks art that faces left, since the stage expects art facing right.
# `local` instead of `file` reads a render made by scripts/spine-render.py from the game's own
# Spine files; where that render is not on the machine (as in GitHub Actions) the clip already
# in the repo is kept.
JUDGEMENT_IDLE = {"file": "Judgement Bird Idle Animation.gif"}
PB = "tools/unity-renders/punishing-bird/"
SG = "tools/unity-renders/scorched-girl/"
NT1 = "tools/unity-renders/nothing-there-1/"
NT3 = "tools/unity-renders/nothing-there-3/"
FZ = "tools/spine-renders/freischutz/"
MT = "tools/spine-renders/mountain/"
CL = "tools/spine-renders/clerk/"
LR = "tools/spine-renders/little-red/"
BLUE_IDLE = {"file": "Blue Star Breaching Idle Sprite Animation.gif"}

IMPORT: dict[str, dict] = {
    # Punishing Bird, Scorched Girl and Nothing There are Puppet2D rigs animated with Unity
    # AnimationClips, rendered by scripts/unity-render.py (see README). world_anchor keeps
    # their feet where the idle has them, as the game does, instead of at each clip's bottom.
    "clasp": {"tall": 143, "flip": False, "world_anchor": True, "clips": {
        "idle": {"local": PB + "idle.webp"}, "walk": {"local": PB + "fly.webp"},
        "attack": {"local": PB + "peck.webp", "trim": [100, 767]},
        "special": {"local": PB + "bite.webp", "trim": [270, 667], "max_h": 360},
        "dead": {"local": PB + "idle.webp", "synth": "collapse", "first_frame": True}}},
    "ten-past": {"tall": 182, "flip": False, "world_anchor": True, "clips": {
        "idle": {"local": SG + "idle.webp"}, "walk": {"local": SG + "walk.webp"},
        "attack": {"local": SG + "special.webp", "trim": [0, 1900]},
        "dead": {"local": SG + "idle.webp", "synth": "collapse", "first_frame": True}}},
    # Renders of the game's own Spine files (made with scripts/spine-render.py; see README):
    # matan.bytes for Der Freischütz, "mouth monster.bytes" for the Mountain, the employee
    # skeleton (skeleton_3.bytes + skeleton.atlas_15 + skeleton_13.png) for the Clerk.
    "ferrule": {"tall": 275, "flip": False, "clips": {
        "idle": {"local": FZ + "default.webp"}, "walk": {"local": FZ + "default.webp", "synth": "walk", "first_frame": True},
        "attack": {"local": FZ + "ready_shoot.webp", "trim": [0, 1400]}, "special": {"local": FZ + "shoot.webp"},
        "dead": {"local": FZ + "default.webp", "synth": "collapse", "first_frame": True}}},
    # Renders of his real Spine animations (Butterfly.bytes from the game files), made with
    # python scripts/spine-render.py Butterfly.bytes tools/spine-renders/funeral default walk attack_side_2 dead
    "no-such-address": {"tall": 187, "flip": False, "clips": {
        "idle": {"local": "tools/spine-renders/funeral/default.webp", "max_frames": 24},
        "walk": {"local": "tools/spine-renders/funeral/walk.webp", "max_frames": 24},
        "attack": {"local": "tools/spine-renders/funeral/attack_side_2.webp", "trim": [500, 2100]},
        "dead": {"local": "tools/spine-renders/funeral/dead.webp", "speed": 2}}},
    # Her Spine file (skeleton_26.bytes + skeleton.atlas_24 + skeleton_7.png in the rip), so the
    # walk can be her real Dash run; the wiki GIFs were renders of the same animations.
    "padlock-nine": {"tall": 258, "flip": False, "world_anchor": True, "clips": {
        "idle": {"local": LR + "idle.webp"}, "walk": {"local": LR + "dash.webp"},
        "attack": {"local": LR + "axe.webp"}, "special": {"local": LR + "axe_power.webp"},
        "dead": {"local": LR + "dead.webp"}}},
    "spare-key": {"tall": 175, "flip": False, "clips": {
        "idle": {"file": "Bad Wolf-Default.gif"}, "walk": {"file": "Bad Wolf-Move.gif"},
        "attack": {"file": "Bad Wolf-Attack scratch.gif"}, "special": {"file": "Bad Wolf-Howl.gif", "trim": [960, 2300]},
        "dead": {"file": "Bad Wolf-Dead.gif"}}},
    "last-slide": {"tall": 220, "flip": False, "clips": {
        "idle": {"file": "The Queen of Hatred Idle Animation.gif"}, "walk": {"file": "The Queen of Hatred Moving Animation.gif"},
        "attack": {"file": "The Queen of Hatred Attack 1 Animation.gif"},
        "dead": {"file": "The Queen of Hatred Defeat Animation.gif", "trim": [0, 2900], "speed": 1.5, "match": True}}},
    "last-slide-hot": {"tall": 226, "flip": True, "clips": {
        "idle": {"file": "The Queen of Hatred Breaching Idle Animation.gif"}, "walk": {"file": "The Queen of Hatred Breaching Moving Animation.gif"},
        "attack": {"file": "The Queen of Hatred Breaching Attack Animation.gif", "trim": [4800, 8600], "match": True},
        "dead": {"file": "The Queen of Hatred Breaching Idle Animation.gif", "synth": "sink", "first_frame": True}}},
    "lullaby-box": {"tall": 237, "flip": False, "clips": {
        "idle": {"file": "Big Bird Idle Animation.gif"}, "walk": {"file": "Big Bird Moving Animation.gif"},
        "attack": {"file": "Big Bird Attack Animation.gif", "trim": [1300, 2900]}, "special": {"file": "Big Bird Enchant Animation.gif"},
        "dead": {"file": "Big Bird Defeat Animation.gif"}}},
    "running-fare": {"tall": 242, "flip": False, "clips": {
        "idle": JUDGEMENT_IDLE, "walk": {"file": "Judgement Bird Moving Animation.gif"},
        "attack": {"file": "Judgement Bird Attack Animation.gif", "trim": [1000, 2600]}, "dead": {**JUDGEMENT_IDLE, "synth": "collapse"}}},
    # The Mountain has no death below its first stage: at stage 2 and 3 it plays its growth
    # backwards (as in the game, where it drops a stage instead of dying) and then dies.
    "overpacked-1": {"tall": 143, "flip": True, "clips": {
        "idle": {"local": MT + "l1_default.webp"}, "walk": {"local": MT + "l1_walk.webp"},
        "attack": {"local": MT + "l1_attack.webp"}, "dead": {"local": MT + "l1_dead.webp"}}},
    "overpacked-2": {"tall": 215, "flip": True, "clips": {
        "idle": {"local": MT + "l2_change.webp", "trim": [1150, 1200], "synth": "breathe", "first_frame": True},
        "walk": {"local": MT + "l2_walk.webp"}, "attack": {"local": MT + "l2_attack.webp"},
        "dead": {"local": MT + "l2_dead.webp", "speed": 1.4}}},
    "overpacked-3": {"tall": 286, "flip": True, "clips": {
        "idle": {"local": MT + "l3_still.webp", "synth": "breathe"}, "walk": {"local": MT + "l3_walk.webp"},
        "attack": {"local": MT + "l3_attack.webp"}, "dead": {"local": MT + "l3_dead.webp", "speed": 2}}},
    "second-chair": {"tall": 226, "flip": False, "world_anchor": True, "clips": {
        "idle": {"local": NT1 + "idle.webp", "max_frames": 22}, "walk": {"local": NT1 + "run.webp"},
        "attack": {"local": NT1 + "attack.webp"}, "dead": {"local": NT1 + "dead.webp"}}},
    "second-chair-open": {"tall": 275, "flip": False, "world_anchor": True, "clips": {
        "idle": {"local": NT3 + "idle.webp", "max_frames": 24}, "walk": {"local": NT3 + "move.webp", "max_frames": 30},
        "attack": {"local": NT3 + "goodbye.webp", "trim": [400, 1350]},
        "special": {"local": NT3 + "hello.webp", "trim": [0, 700]},
        "dead": {"local": NT3 + "idle.webp", "synth": "collapse", "first_frame": True}}},
    "dead-air": {"tall": 270, "flip": False, "clips": {
        "idle": BLUE_IDLE, "walk": BLUE_IDLE,
        "attack": {"file": "Blue Star skeleton-Casting.gif"}, "special": {"file": "Blue Star skeleton-Cating attack.gif"},
        "dead": {"file": "Blue Star skeleton-Dead 1.gif"}}},
    "stray-mitten": {"tall": 88, "flip": True, "clips": {
        "idle": {"local": CL + "standing.webp"}, "walk": {"local": CL + "walk.webp"},
        "attack": {"local": CL + "knife.webp"}, "dead": {"local": CL + "dead.webp"}}},
}


def ease(u: float) -> float:
    u = min(1.0, max(0.0, u))
    return u * u * (3 - 2 * u)


def lerp(a, b, u):
    return a + (b - a) * u


class Source:
    """One wiki file or local render, read lazily so 800-frame GIFs never sit in memory whole."""

    def __init__(self, key: str):
        self.title = key
        if key.startswith("local:"):
            self.data = (ROOT / key[6:]).read_bytes()
        else:
            info = image_info([key])
            meta = info.get(key) or (next(iter(info.values())) if len(info) == 1 else None)
            if not meta:
                raise FileNotFoundError(f"wiki file not found: {key}")
            self.data = download(meta["url"])
        self.durs = webp_durations(self.data)
        if not self.durs:
            with Image.open(io.BytesIO(self.data)) as im:
                for fr in ImageSequence.Iterator(im):
                    ms = int(fr.info.get("duration", im.info.get("duration", 100)) or 0)
                    self.durs.append(ms if ms > 10 else 100)
        self.size = Image.open(io.BytesIO(self.data)).size

    def frames(self, wanted: set[int] | None = None):
        with Image.open(io.BytesIO(self.data)) as im:
            for i, fr in enumerate(ImageSequence.Iterator(im)):
                if wanted is None or i in wanted:
                    yield i, fr.convert("RGBA")


def webp_durations(data: bytes) -> list[int]:
    """Frame durations of an animated WebP, read from its ANMF chunks (Pillow 13 no longer
    reports them). Empty for anything that is not an animated WebP."""
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        return []
    out, pos = [], 12
    while pos + 8 <= len(data):
        tag, size = data[pos:pos + 4], int.from_bytes(data[pos + 4:pos + 8], "little")
        if tag == b"ANMF":
            ms = int.from_bytes(data[pos + 20:pos + 23], "little")
            out.append(ms if ms > 10 else 100)
        pos += 8 + size + (size & 1)
    return out


_SOURCES: dict[str, Source] = {}


def src_key(spec: dict) -> str:
    return "local:" + spec["local"] if spec.get("local") else spec["file"]


def source(key: str) -> Source:
    if key not in _SOURCES:
        _SOURCES[key] = Source(key)
    return _SOURCES[key]


def render_origin(spec: dict):
    """Where a local render's rig origin sits in its image (from the render's .json), if known."""
    if not spec.get("local"):
        return None
    side = (ROOT / spec["local"]).with_suffix(".json")
    if not side.exists():
        return None
    o = json.loads(side.read_text(encoding="utf-8")).get("origin")
    return (float(o[0]), float(o[1])) if o else None


def source_meta(spec: dict) -> dict:
    """Where a clip came from, for the wiki_import record in sprites.json."""
    if spec.get("local"):
        side = (ROOT / spec["local"]).with_suffix(".json")
        info = json.loads(side.read_text(encoding="utf-8")) if side.exists() else {}
        what = "Spine render of " + info.get("skeleton", "?") if "skeleton" in info else "Unity render of " + info.get("prefab", "?")
        return {"file": f"{what} / {info.get('animation', '?')}",
                "local_render": spec["local"]}
    return {"file": "File:" + spec["file"],
            "source_page": "https://lobotomycorporation.wiki.gg/wiki/" + quote(("File:" + spec["file"]).replace(" ", "_"))}


def mask_near_color(im: Image.Image, n: int) -> Image.Image:
    import numpy as np
    from PIL import ImageFilter
    a = np.asarray(im)
    bright = ((a[..., :3].max(axis=2) > 80) & (a[..., 3] > 40)).astype("uint8") * 255
    keep = np.asarray(Image.fromarray(bright).filter(ImageFilter.MaxFilter(2 * n + 1))) > 0
    out = a.copy()
    out[..., 3] = np.where(keep, a[..., 3], 0)
    return Image.fromarray(out, "RGBA")


def prep(fr: Image.Image, spec: dict) -> Image.Image:
    if spec.get("crop"):
        fr = fr.crop(tuple(spec["crop"]))
    if spec.get("near_color"):
        fr = mask_near_color(fr, spec["near_color"])
    return fr


def bbox(im: Image.Image, thresh: int = 24):
    return im.getchannel("A").point(lambda a: 255 if a > thresh else 0).getbbox()


def grow(box, other):
    if not other:
        return box
    if not box:
        return other
    return (min(box[0], other[0]), min(box[1], other[1]), max(box[2], other[2]), max(box[3], other[3]))


def foot(im: Image.Image) -> tuple[float, float] | None:
    """Feet = bottom of the solid pixels; x = centre of the solid pixels in the lowest 12%."""
    import numpy as np
    a = np.asarray(im.getchannel("A")) > 128
    ys = np.nonzero(a.any(axis=1))[0]
    if not len(ys):
        return None
    top, bottom = ys[0], ys[-1] + 1
    band = a[max(top, bottom - max(3, int((bottom - top) * 0.12))):bottom]
    xs = np.nonzero(band)[1]
    return float(xs.mean()) + 0.5, float(bottom)


def window(durs: list[int], spec: dict) -> tuple[list[int], list[int]]:
    """Indices and durations of the frames inside spec['trim'] (all frames if no trim)."""
    if not spec.get("trim"):
        return list(range(len(durs))), durs
    a, b = spec["trim"]
    idx, t = [], 0
    for i, d in enumerate(durs):
        if t + d > a and t < b:
            idx.append(i)
        t += d
    return idx, [durs[i] for i in idx]


def split_ms(total: float, n: int) -> list[int]:
    out, acc = [], 0.0
    for k in range(n):
        nxt = round(total * (k + 1) / n)
        out.append(max(11, int(nxt - acc)))
        acc = nxt
    return out


def pick(times: list[int], t: float) -> int:
    """Position in a list of frame durations that is showing at time t."""
    acc = 0
    for i, d in enumerate(times):
        acc += d
        if t < acc:
            return i
    return len(times) - 1


def load_clip(spec: dict, first_only: bool = False):
    """Frames of a file inside its trim window, cropped to their content, at working size.
    Returns (frames, durations, crop_box_in_source_px, k = working px per source px, first_h)."""
    src = source(src_key(spec))
    idx, durs = window(src.durs, spec)
    if first_only:
        idx, durs = idx[:1], durs[:1]
    box, first_h = None, None
    for i, fr in src.frames(set(idx)):
        fr = prep(fr, spec)
        box = grow(box, bbox(fr))
        if first_h is None:
            b2 = bbox(fr, 128)
            first_h = (b2[3] - b2[1]) if b2 else None
    if not box:
        raise ValueError(f"{src_key(spec)}: nothing visible")
    box = (max(0, box[0] - 2), max(0, box[1] - 2), box[2] + 2, box[3] + 2)
    cw, ch = box[2] - box[0], box[3] - box[1]
    k = min(1.0, WORK_MAX[0] / cw, WORK_MAX[1] / ch)
    return src, idx, durs, box, k, first_h


def sample_file(spec: dict, clip: str, dur_ms: float | None):
    """A file clip resampled to its playing time: natural speed for loops, `speed` for
    dead clips, and squeezed or stretched to the simulation's duration for attacks."""
    src, idx, durs, box, k, first_h = load_clip(spec)
    total = sum(durs)
    out_total = dur_ms if dur_ms else total / spec.get("speed", 1)
    n = max(1, min(len(idx), spec.get("max_frames", MAX_FRAMES), round(out_total / MIN_FRAME_MS)))
    rate = total / out_total
    # one-shots end on their last frame; loops wrap
    if clip in LOOPS:
        picks = [pick(durs, (j * out_total / n) * rate) for j in range(n)]
    else:
        picks = [pick(durs, (j * out_total / max(1, n - 1)) * rate if n > 1 else 0) for j in range(n)]
    want = {idx[p] for p in picks}
    got = {}
    for i, fr in src.frames(want):
        fr = prep(fr, spec).crop(box)
        if k < 1:
            fr = fr.resize((max(1, round(fr.width * k)), max(1, round(fr.height * k))), Image.LANCZOS)
        got[i] = fr
    frames = [got[idx[p]] for p in picks]
    return frames, split_ms(out_total, n), box, k, first_h, total


SYNTH_MS = {"breathe": 1800, "hover": 1100, "walk": 720, "hop": 560, "collapse": 1000, "sink": 1100}
SYNTH_FPS = {"breathe": 12, "hover": 16, "walk": 20, "hop": 20}


def pose(kind: str, p: float, peak: float):
    """(dx, dy, rotation°, sx, sy, brightness, orange tint, alpha) at progress p.
    dx/dy are fractions of the body's width/height. Positive rotation leans forward."""
    dx = dy = rot = 0.0
    sx = sy = bright = alpha = 1.0
    tint = 0.0
    tau = 2 * math.pi
    if kind == "breathe":
        s = math.sin(tau * p); sy, sx = 1 + 0.022 * s, 1 - 0.01 * s
    elif kind == "hover":
        dy = -0.07 * (0.5 + 0.5 * math.sin(tau * p)); sy = 1 + 0.02 * math.sin(2 * tau * p)
    elif kind == "walk":
        s = math.sin(tau * p); a = abs(s)
        dy, rot = -0.045 * a, 2.5 * s
        sy, sx = 1 - 0.02 * (1 - a), 1 + 0.02 * (1 - a)
    elif kind == "hop":
        a = abs(math.sin(tau * p)); land = (1 - a) ** 4
        dy, sy, sx = -0.2 * a, 1 - 0.08 * land, 1 + 0.06 * land
    elif kind in ("lunge", "lunge_big"):
        big = 1.5 if kind == "lunge_big" else 1.0
        wind, hold = peak * 0.62, min(0.97, peak + 0.12)
        back = (-0.08 * big, -5 * big, 1 - 0.03 * big, 1 + 0.03 * big)
        hit = (0.22 * big, 7 * big, 1 + 0.1 * big, 1 - 0.06 * big)
        if p < wind:
            u = ease(p / max(wind, 1e-3)); v = [lerp(0, b, u) for b in (back[0], back[1])] + [lerp(1, back[2], u), lerp(1, back[3], u)]
        elif p < peak:
            u = ease((p - wind) / max(peak - wind, 1e-3)); v = [lerp(b, h, u) for b, h in zip(back, hit)]
        elif p < hold:
            v = list(hit)
        else:
            u = ease((p - hold) / max(1 - hold, 1e-3)); v = [lerp(h, r, u) for h, r in zip(hit, (0, 0, 1, 1))]
        dx, rot, sx, sy = v
        if big > 1:
            bright = 1 + 0.4 * max(0.0, 1 - abs(p - peak) / 0.1)
    elif kind == "recoil":
        if p < peak:
            u = ease(p / max(peak, 1e-3)); rot, dx = 2 * u, 0.02 * u
        else:
            u = ease((p - peak) / 0.35) if p < peak + 0.35 else 1.0
            rot, dx = lerp(-6, 0, u), lerp(-0.07, 0, u)
            bright = 1 + 0.45 * max(0.0, 1 - (p - peak) / 0.08)
    elif kind == "cast":
        if p < peak:
            u = ease(p / max(peak, 1e-3))
        else:
            u = 1 - ease((p - peak) / max(1 - peak, 1e-3))
        dy, sy, sx = -0.06 * u, 1 + 0.05 * u, 1 - 0.02 * u
        bright = 1 + 0.25 * u + 0.2 * max(0.0, 1 - abs(p - peak) / 0.06)
    elif kind == "swell":
        if p < peak:
            u = (p / max(peak, 1e-3)) ** 2
            dx = 0.025 * u * math.sin(p * 140)
            sx = sy = 1 + 0.12 * u; tint, bright = 0.55 * u, 1 + 0.5 * u
        else:
            u = ease((p - peak) / 0.25) if p < peak + 0.25 else 1.0
            sx = sy = lerp(1.12, 1, u); tint, bright = lerp(0.8, 0, u), lerp(1.8, 0.85, u) if u < 1 else 1.0
    elif kind == "collapse":
        if p < 0.55:
            rot = -88 * (p / 0.55) ** 2
        elif p < 0.7:
            rot = -88 + 5 * math.sin((p - 0.55) / 0.15 * math.pi)
        else:
            rot = -88
        if p > 0.6:
            u = ease((p - 0.6) / 0.4); bright, alpha = 1 - 0.4 * u, 1 - 0.1 * u
    elif kind == "sink":
        u = ease(min(1.0, p / 0.7))
        sy, sx = 1 - 0.62 * u, 1 + 0.22 * u
        bright, alpha = 1 - 0.45 * ease(p), 1 - 0.1 * ease(p)
    return dx, dy, rot, sx, sy, bright, tint, alpha


def synth(spec: dict, clip: str, dur_ms: float | None, peak: float):
    """Animates a still (or a looping animation) by moving it around its feet."""
    import numpy as np
    first_only = spec.get("first_frame") or len(source(src_key(spec)).durs) == 1
    frames, durs, box, k, first_h, _ = sample_file({**spec, "speed": 1}, "idle", None) if not first_only else (None,) * 6
    if first_only:
        src, idx, d0, box, k, first_h = load_clip(spec, first_only=True)
        fr = next(f for _, f in src.frames({idx[0]}))
        fr = prep(fr, spec).crop(box)
        if k < 1:
            fr = fr.resize((max(1, round(fr.width * k)), max(1, round(fr.height * k))), Image.LANCZOS)
        frames, durs = [fr], [100]
    kind = spec["synth"]
    T = dur_ms or SYNTH_MS[kind]
    fps = SYNTH_FPS.get(kind, 24)
    n = max(6, min(MAX_FRAMES, round(T / 1000 * fps)))
    fw, fh = frames[0].size
    ax, ay = foot(frames[0]) or (fw / 2, fh)
    b0 = bbox(frames[0], 128) or (0, 0, fw, fh)
    bw, bh = b0[2] - b0[0], b0[3] - b0[1]
    pad = int(max(fw, fh) * 0.9)
    W, H = fw + 2 * pad, fh + 2 * pad
    P = (ax + pad, ay + pad)
    loop = clip in LOOPS
    src_total = sum(durs)
    out = []
    for j in range(n):
        p = j / n if loop else j / (n - 1)
        fr = frames[pick(durs, (p * T) % src_total)] if len(frames) > 1 else frames[0]
        dx, dy, rot, sx, sy, bright, tint, alpha = pose(kind, p, peak)
        c, s_ = math.cos(math.radians(rot)), math.sin(math.radians(rot))
        m = ((c / sx, s_ / sx), (-s_ / sy, c / sy))  # inverse of rotate·scale
        ox, oy = P[0] + dx * bw, P[1] + dy * bh
        data = (m[0][0], m[0][1], ax - m[0][0] * ox - m[0][1] * oy,
                m[1][0], m[1][1], ay - m[1][0] * ox - m[1][1] * oy)
        img = fr.convert("RGBa").transform((W, H), Image.AFFINE, data, resample=Image.BICUBIC).convert("RGBA")
        if kind == "collapse":  # keep the lowest point on the floor while it tips over
            b = bbox(img, 128)
            if b and b[3] > P[1]:
                img = img.transform((W, H), Image.AFFINE, (1, 0, 0, 0, 1, round(b[3] - P[1])), resample=Image.NEAREST)
        if bright != 1 or tint or alpha != 1:
            a = np.asarray(img).astype(np.float32)
            rgb = a[..., :3] * bright
            if tint:
                rgb = rgb * (1 - tint) + np.array([255, 150, 50], np.float32) * tint
            a[..., :3] = np.clip(rgb, 0, 255)
            a[..., 3] *= alpha
            img = Image.fromarray(a.astype(np.uint8), "RGBA")
        out.append(img)
    union = None
    for img in out:
        union = grow(union, bbox(img))
    union = (max(0, union[0] - 2), max(0, union[1] - 2), min(W, union[2] + 2), min(H, union[3] + 2))
    out = [img.crop(union) for img in out]
    anchor = (P[0] - union[0], P[1] - union[1])
    return out, split_ms(T, n), box, k, first_h, anchor


def encode(frames: list[Image.Image], durs: list[int], once: bool, file_h: int) -> tuple[bytes, int, int, int]:
    """Smallest acceptable WebP under CLIP_CAP: lowers quality, then size, then frame count."""
    frames, durs = list(frames), list(durs)
    for thin_round in range(3):
        for mult in (1.0, 0.88, 0.76, 0.66, 0.58, 0.5):
            h = max(24, round(file_h * mult))
            w = max(1, round(frames[0].width * h / frames[0].height))
            sized = [f.resize((w, h), Image.LANCZOS) if f.size != (w, h) else f for f in frames]
            for q in (80, 68, 56, 46, 38):
                buf = io.BytesIO()
                if len(sized) > 1:
                    sized[0].save(buf, "WEBP", save_all=True, append_images=sized[1:], duration=durs,
                                  loop=1 if once else 0, quality=q, alpha_quality=max(70, q), method=4)
                else:
                    sized[0].save(buf, "WEBP", quality=q, alpha_quality=max(70, q), method=4)
                if buf.tell() <= CLIP_CAP:
                    return buf.getvalue(), w, h, len(sized)
        if len(frames) <= 8:
            break
        merged_f, merged_d = [], []
        for i in range(0, len(frames), 2):
            merged_f.append(frames[i]); merged_d.append(sum(durs[i:i + 2]))
        frames, durs = merged_f, merged_d
    raise ValueError(f"could not get under {CLIP_CAP // 1024} KB")


def strip(name: str, spec: dict):
    """12 frames across a source clip with their times, for choosing trims."""
    src = source(src_key(spec))
    idx, durs = window(src.durs, spec)
    starts, t = [], 0
    for d in durs:
        starts.append(t); t += d
    picks = sorted({idx[round(j * (len(idx) - 1) / 11)] for j in range(12)}) if len(idx) > 1 else idx
    box = None
    frames = {}
    for i, fr in src.frames(set(picks)):
        fr = prep(fr, spec); frames[i] = fr; box = grow(box, bbox(fr))
    if not box:
        return
    cell = 150
    sheet = Image.new("RGB", (cell * len(picks), cell + 22), (34, 36, 40))
    d = ImageDraw.Draw(sheet)
    off = spec.get("trim", [0])[0]
    for j, i in enumerate(picks):
        fr = frames[i].crop(box); fr.thumbnail((cell - 4, cell - 4))
        bg = Image.new("RGBA", (cell - 2, cell - 2), (78, 82, 92, 255)); bg.alpha_composite(fr, ((cell - 2 - fr.width) // 2, (cell - 2 - fr.height) // 2))
        sheet.paste(bg.convert("RGB"), (j * cell, 0))
        d.text((j * cell + 4, cell + 3), f"{off + starts[idx.index(i)]} ms", fill=(150, 230, 160), font=font(13))
    STRIPS.mkdir(parents=True, exist_ok=True)
    sheet.save(STRIPS / f"{name}.png")


def run_import(only: set[str] | None = None) -> int:
    """Rebuild every form, or only the forms in `only` (the rest stay exactly as they are).
    A `local` render that is not on this machine keeps the clip already in the repo."""
    import shutil
    clip_times = json.loads(CLIPS_FILE.read_text(encoding="utf-8"))
    old = json.loads(SIZES_FILE.read_text(encoding="utf-8"))
    sizes: dict[str, dict] = dict(old) if only else {}
    failures: list[str] = []
    out_dir = ROOT / "public" / "sprites.new"
    if out_dir.exists():
        import shutil; shutil.rmtree(out_dir)
    for form, cfg in IMPORT.items():
        if only and form not in only:
            continue
        timing = clip_times.get(form, {})
        need = ["idle", "walk", "dead", *[c for c in timing if not c.startswith("_")]]
        missing = [c for c in need if c not in cfg["clips"]]
        if missing:
            failures.append(f"{form}: no source for {missing}")
            continue
        entry = {"w": 0, "h": 0, "path": f"/sprites/{form}", "files": {}, "clips": {}, "wiki_import": {}}
        scale = None      # stage px per source px, fixed by the idle pose
        idle_first = None
        world_foot = None  # idle feet relative to the render's origin (world_anchor forms)
        prev = old.get(form, {})
        for clip in sorted(cfg["clips"], key=lambda c: c != "idle"):
            spec = cfg["clips"][clip]
            if spec.get("local") and not (ROOT / spec["local"]).exists():
                kept = SPRITES / form / f"{clip}.webp"
                if not kept.exists() or clip not in prev.get("clips", {}):
                    failures.append(f"{form}/{clip}: render {spec['local']} is missing and there is no earlier clip to keep")
                    continue
                (out_dir / form).mkdir(parents=True, exist_ok=True)
                shutil.copy2(kept, out_dir / form / f"{clip}.webp")
                for key in ("clips", "files", "wiki_import"):
                    if clip in prev.get(key, {}):
                        entry[key][clip] = prev[key][clip]
                if clip == "idle":
                    entry["w"], entry["h"] = prev.get("w", 0), prev.get("h", 0)
                    scale, idle_first = prev.get("scale"), prev.get("idle_first")
                    if (SPRITES / form / "still.webp").exists():
                        shutil.copy2(SPRITES / form / "still.webp", out_dir / form / "still.webp")
                        entry["files"]["still"] = f"/sprites/{form}/still.webp"
                print(f"KEPT {form}/{clip}: {spec['local']} is not on this machine", flush=True)
                continue
            t = timing.get(clip)
            dur_ms = t["dur"] * 1000 if t else None
            peak = (t["hits"][0] / t["dur"]) if t and t["hits"] else 0.5
            try:
                if spec.get("synth"):
                    frames, durs, box, k, first_h, anchor = synth(spec, clip, dur_ms, peak)
                    src_ms = None
                else:
                    frames, durs, box, k, first_h, src_ms = sample_file(spec, clip, dur_ms)
                    anchor = foot(frames[0]) or (frames[0].width / 2, frames[0].height)
                    org = render_origin(spec) if cfg.get("world_anchor") else None
                    if org is not None:  # keep the feet where the idle has them, as the game does
                        if clip == "idle":
                            world_foot = (box[0] + anchor[0] / k - org[0], box[1] + anchor[1] / k - org[1])
                        elif world_foot is not None:
                            anchor = ((org[0] + world_foot[0] - box[0]) * k, (org[1] + world_foot[1] - box[1]) * k)
                    if not spec.get("trim") and not spec.get("local") and clip not in LOOPS:
                        strip(f"{form}-{clip}", spec)
                if clip == "idle":
                    solid = bbox(frames[0], 128)
                    idle_first = first_h
                    scale = cfg["tall"] / (((solid[3] - solid[1]) if solid else frames[0].height) / k)
                    entry["scale"], entry["idle_first"] = round(scale, 5), idle_first
                if scale is None:
                    raise ValueError("the idle clip was kept from an older import that did not record its scale; re-import idle too")
                clip_scale = scale * spec.get("scale", 1)
                if spec.get("match") and first_h and idle_first:
                    clip_scale *= idle_first / first_h
                disp = clip_scale / k  # stage px per working px
                w, h = frames[0].size
                file_h = min(spec.get("max_h", FILE_MAX_H), h, math.ceil(h * disp * 1.05))
                payload, fw, fh, nf = encode(frames, durs, clip not in LOOPS, file_h)
                dest = out_dir / form / f"{clip}.webp"
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(payload)
                flip = spec.get("flip", cfg["flip"])
                entry["clips"][clip] = {"w": round(w * disp, 1), "h": round(h * disp, 1), "ax": round(anchor[0] * disp, 1),
                                        "ay": round(anchor[1] * disp, 1), **({"flip": True} if flip else {})}
                entry["files"][clip] = f"/sprites/{form}/{clip}.webp"
                entry["wiki_import"][clip] = {
                    **source_meta(spec),
                    **({"animated_in_code": spec["synth"]} if spec.get("synth") else {}),
                    **({"trim_ms": spec["trim"]} if spec.get("trim") else {}),
                    "frames": nf, "duration_ms": sum(durs), "webp_bytes": len(payload)}
                ratio = f"  first/idle height {first_h / idle_first:.2f}" if first_h and idle_first and clip != "idle" else ""
                print(f"OK {form}/{clip}: {fw}x{fh} file, {entry['clips'][clip]['w']:.0f}x{entry['clips'][clip]['h']:.0f} on stage, "
                      f"{nf}f {sum(durs)}ms{f' (source {src_ms}ms)' if src_ms else ''}, {len(payload) // 1024} KB{ratio}", flush=True)
                if clip == "idle":
                    entry["w"], entry["h"] = fw, fh
                    still = frames[0].copy()
                    still.thumbnail((240, 160), Image.LANCZOS)
                    buf = io.BytesIO(); still.save(buf, "WEBP", quality=82, alpha_quality=90, method=4)
                    (out_dir / form / "still.webp").write_bytes(buf.getvalue())
                    entry["files"]["still"] = f"/sprites/{form}/still.webp"
            except Exception as e:  # report every problem, not just the first
                failures.append(f"{form}/{clip}: {type(e).__name__}: {e}")
                print(f"FAILED {form}/{clip}: {type(e).__name__}: {e}", flush=True)
        sizes[form] = entry
    if failures:
        print("\nNot imported; public/sprites left as it was:\n  " + "\n  ".join(failures))
        shutil.rmtree(out_dir, ignore_errors=True)
        return 1
    if only:
        for form in only:
            if (out_dir / form).exists():
                shutil.rmtree(SPRITES / form, ignore_errors=True)
                (out_dir / form).rename(SPRITES / form)
        shutil.rmtree(out_dir, ignore_errors=True)
    else:
        shutil.rmtree(SPRITES)
        out_dir.rename(SPRITES)
    for form, entry in sizes.items():
        clip_times.setdefault(form, {})["_files"] = entry["files"]
    SIZES_FILE.write_text(json.dumps(sizes, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    CLIPS_FILE.write_text(json.dumps(clip_times, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    total = sum(p.stat().st_size for p in (ROOT / "public").rglob("*") if p.is_file())
    sprites_total = sum(p.stat().st_size for p in SPRITES.rglob("*") if p.is_file())
    print(f"\nsprites {sprites_total / 1048576:.2f} MB, all of /public {total / 1048576:.2f} MB of 15 MB")
    return 0 if total < PUBLIC_LIMIT else 1


# ---------------------------------------------------------------- categories
CATEGORIES = ["Category:Abnormality Sprite Active Animations", "Category:Abnormality Sprite Idle Animations"]
# File-name prefixes of Abnormalities that are not in the roster, so only unidentified files get previewed.
OTHERS = re.compile(r"^(Backward Clock|BlackSwan|Blackcorps|Pinkcorps|Bunny|Censored|CENSORED|Child of the Galaxy|FairyAgent|Faith|Firebird|"
                    r"Fragment of the Universe|GIANTB|Grave of Cherry|Il Pianto|IronMaiden|Laetitia|Lumberjack|MagicalGirl3|MUSHRO|MustLook|"
                    r"Ppodae|Scarecrow|Scythe Apostle|Shark|SilentOrchestra|Singing Machine|Spear Apostle|Apocalypse Bird|Army in Black|"
                    r"Big Eyes|Clouded Monk|Dream of a Black Swan|Entrance to the Black Forest|Express Train|Fairy Festival|Happy Teddy|"
                    r"Long Arms|Meat Lantern|Melting Love|Old Faith|Porccubus|Schadenfreude|Small Beak|The Burrowing Heaven|"
                    r"The Dreaming Current|The Firebird|The King of Greed|The Knight of Despair|The Naked Nest|TreeTree|Void Dream|"
                    r"Warm-Hearted Woodsman|WhiteNight|Yin|Psd Magicalfriend)", re.I)


def categories() -> int:
    """Lists both sprite-animation categories and previews files that name no known Abnormality."""
    PREVIEW.mkdir(parents=True, exist_ok=True)
    known = set()
    idx = PREVIEW / "index.json"
    if idx.exists():
        for rows in json.loads(idx.read_text(encoding="utf-8"))["files"].values():
            known |= {r["title"] for r in rows}
    roster = re.compile("|".join(re.escape(p) for _, ps in ROSTER.values() for p in ps), re.I)
    listing = {}
    for cat in CATEGORIES:
        listing[cat] = [m["title"].removeprefix("File:") for m in api_all(
            {"action": "query", "list": "categorymembers", "cmtitle": cat, "cmtype": "file", "cmlimit": "max"}, "categorymembers")]
        print(f"{cat}: {len(listing[cat])} files", flush=True)
    every = sorted({t for ts in listing.values() for t in ts})
    unknown = [t for t in every if t not in known and not OTHERS.search(t)]
    print("roster files in the categories:", sorted(t for t in every if roster.search(t) or t in known))
    print("unidentified:", unknown, flush=True)
    info = image_info(unknown)
    tiles = []
    for t in unknown:
        try:
            frames, times = read_frames(download(info[t]["url"]))
            tiles.append((len(tiles) + 1, t, frames, times))
        except Exception as e:
            print(f"  skip {t}: {e}")
    f12, f14 = font(12), font(15)
    cell, cols = 112, 3
    tw, th = cell * 3 + 16, cell + 44
    rows_n = max(1, (len(tiles) + cols - 1) // cols)
    sheet = Image.new("RGB", (cols * tw, 30 + rows_n * th), (34, 36, 40))
    d = ImageDraw.Draw(sheet)
    d.text((6, 6), "unidentified files in the sprite animation categories", fill=(255, 220, 120), font=f14)
    for i, (n, t, frames, times) in enumerate(tiles):
        x, y = (i % cols) * tw, 30 + (i // cols) * th
        for j, fr in enumerate((frames[0], frames[len(frames) // 2], frames[-1])):
            th_ = fr.copy(); th_.thumbnail((cell - 6, cell - 6))
            bg = Image.new("RGBA", (cell - 4, cell - 4), (78, 82, 92, 255)); bg.alpha_composite(th_, ((cell - 4 - th_.width) // 2, (cell - 4 - th_.height) // 2))
            sheet.paste(bg.convert("RGB"), (x + 4 + j * cell, y + 2))
        d.text((x + 6, y + cell + 1), f"#{n}  {frames[0].width}x{frames[0].height}  {len(frames)}f  {sum(times)}ms", fill=(150, 230, 160), font=f12)
        d.text((x + 6, y + cell + 17), t[:52], fill=(225, 225, 225), font=f12)
    sheet.save(PREVIEW / "unidentified.png")
    (PREVIEW / "categories.json").write_text(json.dumps(listing, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    return 0


def main() -> int:
    mode = sys.argv[1] if len(sys.argv) > 1 else "import"
    if mode == "discover":
        return discover()
    if mode == "import":
        only = next((a.split("=", 1)[1] for a in sys.argv[2:] if a.startswith("--only=")), "")
        return run_import(set(only.split(",")) if only else None)
    if mode == "categories":
        return categories()
    print(f"Unknown mode {mode!r}; use discover or import")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
