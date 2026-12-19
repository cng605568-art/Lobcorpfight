#!/usr/bin/env python3
"""Build the stage pictures from Lobotomy Corporation's control-room background.

    python scripts/build-stage.py path/to/AngelaBackground.png

Writes public/stage/platform.webp (world y 0..900), roof.webp (the 700 px above it,
seen when the camera zooms out) and front.webp (a light foreground shade). The desk and
chair are painted out of the floor so the fighters have a clear floor to stand on.
AngelaBackground.png is the 1920x1080 room behind the Sephirah monitor wall.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "stage"
FLOOR = 742            # world y of the fighters' feet (src/game/stageView.ts)
FEET_IN_ROOM = 870     # source y on the room's grey floor where the feet should land
SCALE = 0.9            # whole monitor wall visible at the default zoom
WORLD_W, WORLD_H, ROOF_H, BACK_X = 2000, 900, 700, -200


def clear_floor(a: np.ndarray) -> np.ndarray:
    """Rebuild the floor under the desk and chair, row by row, from clean floor on both sides."""
    out = a.astype(np.float32).copy()
    patches = [  # (x0, x1, y0, y1) in source pixels; later patches sample the cleaned floor
        (536, 1394, 712, 946),    # desk, its flared legs, its base and the shadow under it
        (1096, 1344, 740, 1046),  # chair
    ]
    for x0, x1, y0, y1 in patches:
        for y in range(y0, y1):
            left = out[y, x0 - 12:x0 - 2].mean(axis=0)
            right = out[y, x1 + 2:x1 + 12].mean(axis=0)
            t = np.linspace(0, 1, x1 - x0)[:, None]
            out[y, x0:x1] = left * (1 - t) + right * t
    # soften the seams of the patch so it doesn't show as a hard-edged box
    img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    blur = np.asarray(img.filter(ImageFilter.GaussianBlur(3))).astype(np.float32)
    mask = np.zeros(a.shape[:2], np.float32)
    for x0, x1, y0, y1 in patches:
        mask[y0:y1, x0:x1] = 1
    edge = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))).astype(np.float32) / 255
    edge = (edge * (1 - edge) * 4)[..., None]  # strongest right on the patch border
    out = np.asarray(img).astype(np.float32) * (1 - edge) + blur * edge
    return np.clip(out, 0, 255).astype(np.uint8)


def main() -> int:
    src = Image.open(sys.argv[1]).convert("RGB")
    a = clear_floor(np.asarray(src))
    room = Image.fromarray(a).resize((round(src.width * SCALE), round(src.height * SCALE)), Image.LANCZOS)

    # One tall canvas from world y -700 to 900, x -200 to 1800.
    H = ROOF_H + WORLD_H
    wall = np.array(a[300:700, 40:120].reshape(-1, 3).mean(axis=0))      # dark side-wall colour
    floor = np.array(a[1050:1078, 40:400].reshape(-1, 3).mean(axis=0))   # dark front strip colour
    canvas = np.zeros((H, WORLD_W, 3), np.float32)
    top = ROOF_H + FLOOR - FEET_IN_ROOM * SCALE    # canvas y of the room's top edge
    for y in range(H):  # ceiling fades darker upwards, floor colour below the room
        k = max(0.0, min(1.0, (top - y) / 600))
        canvas[y] = wall * (1 - 0.55 * k) if y < top + room.height else floor
    canvas = Image.fromarray(canvas.astype(np.uint8))
    left = (WORLD_W - room.width) // 2
    # feather the room's edges into the surrounding wall colour
    fade = np.ones((room.height, room.width), np.float32)
    ramp = np.linspace(0, 1, 40)
    fade[:, :40] *= ramp; fade[:, -40:] *= ramp[::-1]; fade[:40, :] *= ramp[:, None]
    canvas.paste(room, (left, round(top)), Image.fromarray((fade * 255).astype(np.uint8)))

    OUT.mkdir(parents=True, exist_ok=True)
    canvas.crop((0, ROOF_H, WORLD_W, H)).save(OUT / "platform.webp", "WEBP", quality=84, method=6)
    canvas.crop((0, 0, WORLD_W, ROOF_H)).resize((WORLD_W // 2, ROOF_H // 2), Image.LANCZOS).save(OUT / "roof.webp", "WEBP", quality=80, method=6)
    # Foreground: a soft dark edge along the bottom, moving a little faster for depth.
    fw, fh = 1000, 450
    shade = np.zeros((fh, fw, 4), np.uint8)
    rows = np.clip((np.arange(fh) - fh * 0.9) / (fh * 0.1), 0, 1)
    shade[..., 3] = (rows[:, None] * 150).astype(np.uint8)
    shade[..., :3] = (np.array(floor) * 0.5).astype(np.uint8)
    Image.fromarray(shade, "RGBA").save(OUT / "front.webp", "WEBP", quality=80, method=6)
    for n in ("platform", "roof", "front"):
        print(n, (OUT / f"{n}.webp").stat().st_size // 1024, "KB")
    print("pit colour", "#%02x%02x%02x" % tuple(int(c) for c in floor))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
