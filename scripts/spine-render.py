#!/usr/bin/env python3
"""Render Spine 3.6 skeletons (as ripped from Lobotomy Corporation) to animated WebP.

    python scripts/spine-render.py SKELETON.bytes OUT_DIR [ANIM[=NAME] ...] [--hide SLOT,SLOT] [--show SLOT=ATTACHMENT,...] [--fps 30]

ANIM may chain animations into one clip with + and play a part backwards with a trailing ~,
e.g. "Level2_Change~+Dead=dead" (shrink back from stage 2, then die).

SKELETON.bytes is the Spine JSON (the game ships it as .bytes); X.atlas.bytes and the
texture it names must sit next to it. Every animation (or only the listed ones) is
rendered with the official Spine 3.6 web runtime in headless Chrome, cropped to what
it draws, and saved losslessly as OUT_DIR/<name>.webp plus OUT_DIR/<name>.json with
the frame times and skeleton scale. scripts/wiki-sprites.py imports these renders
through `local` sources.

Needs: pip install playwright pillow; a Chrome or Chromium (CHROME env var, or
/usr/bin/google-chrome). The runtime is downloaded once from the spine-runtimes 3.6
branch into ~/.cache/spine-3.6/.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import os
import urllib.request
from pathlib import Path

from PIL import Image

RUNTIME_URL = "https://raw.githubusercontent.com/EsotericSoftware/spine-runtimes/3.6/spine-ts/build/spine-webgl.js"
CACHE = Path.home() / ".cache" / "spine-3.6" / "spine-webgl.js"

PAGE = """<!doctype html><html><body style="margin:0;background:transparent">
<canvas id="c" width="16" height="16"></canvas></body></html>"""

SETUP = r"""
async ({atlasText, skelText, images, hide, show}) => {
  const canvas = document.getElementById('c');
  const gl = canvas.getContext('webgl', {alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true});
  // Upload textures premultiplied so overlapping translucent parts blend with correct alpha.
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const loaded = {};
  for (const [name, url] of Object.entries(images)) {
    const img = new Image(); img.src = url; await img.decode(); loaded[name] = img;
  }
  const atlas = new spine.TextureAtlas(atlasText, path => {
    const key = Object.keys(loaded).find(k => k.toLowerCase() === path.toLowerCase()) || Object.keys(loaded)[0];
    return new spine.webgl.GLTexture(gl, loaded[key]);
  });
  const json = new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas));
  const data = json.readSkeletonData(JSON.parse(skelText));
  window.__s = {gl, canvas, data, renderer: new spine.webgl.SceneRenderer(canvas, gl), hide, show};
  return {animations: data.animations.map(a => [a.name, a.duration]), slots: data.slots.map(s => s.name),
          width: data.width, height: data.height};
}
"""

FRAMES = r"""
async ({parts, fps}) => {
  const {gl, canvas, data, renderer, hide, show} = window.__s;
  const skel = new spine.Skeleton(data);
  const state = new spine.AnimationState(new spine.AnimationStateData(data));
  // Every frame of every part, in play order: [animation name, time].
  const times = [];
  for (const {name, reverse} of parts) {
    const d = data.findAnimation(name).duration;
    const k = Math.max(1, Math.round(d * fps));
    for (let j = 0; j < k; j++) times.push([name, Math.min(d, (reverse ? k - 1 - j : j) / fps)]);
  }
  const n = times.length;
  const pose = (i) => {
    const [name, t] = times[Math.min(i, n - 1)];
    skel.setToSetupPose();
    state.clearTracks();
    const entry = state.setAnimation(0, name, false);
    entry.trackTime = t;
    state.apply(skel);
    for (const s of skel.slots) {
      if (hide.includes(s.data.name)) s.setAttachment(null);
      if (show[s.data.name]) s.setAttachment(skel.getAttachment(s.data.index, show[s.data.name]));
    }
    skel.updateWorldTransform();
  };
  // Bounds over every frame, so the whole clip shares one canvas.
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  const off = new spine.Vector2(), size = new spine.Vector2();
  for (let i = 0; i < n; i++) {
    pose(i);
    skel.getBounds(off, size, []);
    if (!isFinite(off.x) || size.x <= 0) continue;
    minX = Math.min(minX, off.x); minY = Math.min(minY, off.y);
    maxX = Math.max(maxX, off.x + size.x); maxY = Math.max(maxY, off.y + size.y);
  }
  const pad = 8;
  const w = Math.ceil(maxX - minX) + 2 * pad, h = Math.ceil(maxY - minY) + 2 * pad;
  canvas.width = w; canvas.height = h;
  gl.viewport(0, 0, w, h);
  const cam = renderer.camera;
  cam.position.x = (minX + maxX) / 2; cam.position.y = (minY + maxY) / 2;
  cam.viewportWidth = w; cam.viewportHeight = h; cam.update();
  const out = [];
  for (let i = 0; i < n; i++) {
    pose(i);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    renderer.begin(); renderer.drawSkeleton(skel, true); renderer.end();
    out.push(canvas.toDataURL('image/png'));
  }
  // Root position in image pixels: where the skeleton's origin (its feet) is drawn.
  return {frames: out, originX: pad - minX, originY: pad + maxY, w, h};
}
"""


def runtime() -> str:
    if not CACHE.exists():
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(RUNTIME_URL, CACHE)
    return CACHE.read_text(encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("skeleton", type=Path)
    ap.add_argument("out", type=Path)
    ap.add_argument("anims", nargs="*", help="animation, or animation=output_name")
    ap.add_argument("--fps", type=float, default=30)
    ap.add_argument("--hide", default="", help="comma-separated slots to empty (e.g. weapons)")
    ap.add_argument("--show", default="", help="comma-separated slot=attachment to force")
    ap.add_argument("--list", action="store_true", help="only list animations and slots")
    a = ap.parse_args()

    skel_path = a.skeleton
    atlas_path = skel_path.with_name(skel_path.name.replace(".bytes", ".atlas.bytes"))
    atlas_text = atlas_path.read_text(encoding="utf-8")
    images = {}
    for line in atlas_text.splitlines():
        line = line.strip()
        if line.lower().endswith(".png"):
            png = skel_path.with_name(line)
            if not png.exists():  # rips sometimes rename the texture to match the skeleton
                png = skel_path.with_suffix(".png")
            images[line] = "data:image/png;base64," + base64.b64encode(png.read_bytes()).decode()
    hide = [s for s in a.hide.split(",") if s]
    show = dict(kv.split("=", 1) for kv in a.show.split(",") if "=" in kv)

    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page()
        page.set_content(PAGE)
        page.add_script_tag(content=runtime())
        info = page.evaluate(SETUP, {"atlasText": atlas_text, "skelText": skel_path.read_text(encoding="utf-8"),
                                     "images": images, "hide": hide, "show": show})
        if a.list:
            print("animations:", ", ".join(f"{n} ({d:.2f}s)" for n, d in info["animations"]))
            print("slots:", ", ".join(info["slots"]))
            browser.close()
            return 0
        wanted = a.anims or [n for n, _ in info["animations"]]
        a.out.mkdir(parents=True, exist_ok=True)
        for item in wanted:
            anim, _, name = item.partition("=")
            name = name or anim.replace("~", "-rev").replace("+", "_")
            parts = [{"name": x.rstrip("~"), "reverse": x.endswith("~")} for x in anim.split("+")]
            r = page.evaluate(FRAMES, {"parts": parts, "fps": a.fps})
            frames = [Image.open(io.BytesIO(base64.b64decode(u.split(",", 1)[1]))).convert("RGBA") for u in r["frames"]]
            ms = round(1000 / a.fps)
            frames[0].save(a.out / f"{name}.webp", "WEBP", save_all=True, append_images=frames[1:],
                           duration=[ms] * len(frames), loop=0, lossless=True, method=4)
            (a.out / f"{name}.json").write_text(json.dumps({
                "skeleton": skel_path.name, "animation": anim, "fps": a.fps, "frames": len(frames),
                "size": [r["w"], r["h"]], "origin": [round(r["originX"], 1), round(r["originY"], 1)]}, indent=1) + "\n")
            print(f"{name}: {len(frames)} frames, {r['w']}x{r['h']}", flush=True)
        browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
