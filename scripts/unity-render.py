#!/usr/bin/env python3
"""Render Unity AnimationClips of a 2D creature rig (as ripped from Lobotomy Corporation) to animated WebP.

    python scripts/unity-render.py ASSETS PREFAB OUT_DIR CLIP[=NAME] ... [--fps 30] [--ppu 100] [--hide NAME,NAME]

ASSETS is the `ExportedProject/Assets` folder of an AssetRipper "Export all files" (Unity
project) export. PREFAB is the creature's prefab under it, e.g.
`Resources/prefabs/unit/creatureanimator/SmallBird.prefab`. CLIP is a clip file name in
`AnimationClip/` without `.anim`; `A+B` chains clips into one output and a trailing `~` plays
one backwards, as in spine-render.py.

The game animates these creatures with Puppet2D: sprites, plain meshes and skinned meshes
hung on a bone hierarchy, with every bone keyed on every frame ("Baked" clips). This script
reads the prefab and the clips (Unity YAML), poses the hierarchy per frame, skins the meshes
on the CPU and draws everything in headless Chrome with WebGL, back to front by sorting
order and depth. Particle effects are left out. Output matches spine-render.py: OUT_DIR/<name>.webp
(lossless, one frame per 1/fps s) plus <name>.json, read by scripts/wiki-sprites.py as `local` clips.

Needs: pip install pyyaml numpy pillow playwright; a Chrome or Chromium (CHROME env var or
/usr/bin/google-chrome).
"""
from __future__ import annotations

import argparse
import base64
import bisect
import io
import json
import math
import os
import re
from functools import lru_cache
from pathlib import Path

import numpy as np
import yaml
from PIL import Image

HDR = re.compile(r"^--- !u!(\d+) &(-?\d+)(?: stripped)?\s*$", re.M)
HEX = re.compile(r"^(\s*(?:m_IndexBuffer|_typelessdata): )([0-9a-fA-F]+)\s*$", re.M)  # keep as text, not numbers
LOADER = getattr(yaml, "CSafeLoader", yaml.SafeLoader)


# ------------------------------------------------------------------ Unity YAML
def load_docs(path: Path) -> dict[int, dict]:
    text = HEX.sub(r"\1'\2'", path.read_text(encoding="utf-8"))
    out, ms = {}, list(HDR.finditer(text))
    for i, m in enumerate(ms):
        body = text[m.end(): ms[i + 1].start() if i + 1 < len(ms) else len(text)]
        doc = yaml.load(body, Loader=LOADER)
        (kind, val), = doc.items()
        val["_type"] = kind
        out[int(m.group(2))] = val
    return out


class Assets:
    """Finds assets by GUID through the .meta files of an exported Unity project."""

    def __init__(self, root: Path, guid_map: Path | None = None):
        self.root = root
        self.by_guid: dict[str, Path] = {}
        if guid_map:  # {guid: path relative to root}, for a partial copy of an export without .meta files
            for g, rel in json.loads(guid_map.read_text(encoding="utf-8")).items():
                self.by_guid[g] = root / rel
            return
        for meta in root.rglob("*.meta"):
            with open(meta, encoding="utf-8", errors="replace") as h:
                for line in h:
                    if line.startswith("guid:"):
                        self.by_guid[line.split()[1]] = meta.with_suffix("")
                        break

    @lru_cache(None)
    def doc(self, guid: str):
        p = self.by_guid.get(guid)
        if p is None or p.suffix.lower() == ".png" or not p.exists():
            return None if p is None or not p.exists() else p
        docs = load_docs(p)
        return next(iter(docs.values()))

    def path(self, guid: str) -> Path | None:
        return self.by_guid.get(guid)


def hexarr(s, dtype):
    return np.frombuffer(bytes.fromhex(s or ""), dtype=dtype)


def vertex_streams(vd: dict) -> dict[int, np.ndarray]:
    """Float channels of Unity VertexData by channel number (0 position, 3 uv0). Streams are
    stored one after another, each starting on a 16-byte boundary."""
    n = vd["m_VertexCount"]
    raw = bytes.fromhex(vd["_typelessdata"])
    if n == 0:
        return {}
    sizes = {0: 4, 1: 2, 2: 1, 3: 1, 4: 4}
    strides: dict[int, int] = {}
    for ch in vd["m_Channels"]:
        if ch["dimension"]:
            end = ch["offset"] + ch["dimension"] * sizes.get(ch["format"], 4)
            strides[ch["stream"]] = max(strides.get(ch["stream"], 0), end)
    starts, pos = {}, 0
    for sidx in sorted(strides):
        starts[sidx] = pos
        pos += strides[sidx] * n
        pos = (pos + 15) // 16 * 16
    out = {}
    for ci, ch in enumerate(vd["m_Channels"]):
        if ch["dimension"] == 0 or ch["format"] not in (0, 1):
            continue
        dt, size = ("<f4", 4) if ch["format"] == 0 else ("<f2", 2)
        s_ = ch["stream"]
        arr = np.ndarray((n, ch["dimension"]), dtype=dt, buffer=raw, offset=starts[s_] + ch["offset"],
                         strides=(strides[s_], size))
        out[ci] = arr.astype(np.float32)
    return out


@lru_cache(None)
def texture_size(path: str) -> tuple[int, int]:
    with Image.open(path) as im:
        return im.size


@lru_cache(None)
def sprite_mesh(assets: Assets, guid: str):
    """(vertices xy in units, uvs, indices, texture path) of a Sprite asset. The ripped vertex
    data holds positions only, so UVs come from the sprite's rectangle in its texture."""
    sp = assets.doc(guid)
    if not isinstance(sp, dict) or sp.get("_type") != "Sprite":
        return None
    rd = sp["m_RD"]
    ch = vertex_streams(rd["m_VertexData"])
    idx = hexarr(rd["m_IndexBuffer"], "<u2").astype(np.int32)
    tex = assets.path(rd["texture"].get("guid", ""))
    if tex is None or not tex.exists() or 0 not in ch:
        return None
    xy = ch[0][:, :2].copy()
    ppu = sp["m_PixelsToUnits"]
    rect, piv = sp["m_Rect"], sp["m_Pivot"]
    trect = rd.get("textureRect") or rect
    toff = rd.get("textureRectOffset") or {"x": 0, "y": 0}
    tw, th = texture_size(str(tex))
    px = trect["x"] + xy[:, 0] * ppu + piv["x"] * rect["width"] - toff["x"]
    py = trect["y"] + xy[:, 1] * ppu + piv["y"] * rect["height"] - toff["y"]
    uv = np.c_[px / tw, py / th].astype(np.float32)
    return xy, uv, idx, str(tex)


@lru_cache(None)
def mesh_data(assets: Assets, guid: str):
    m = assets.doc(guid)
    if not isinstance(m, dict) or m.get("_type") != "Mesh":
        return None
    ch = vertex_streams(m["m_VertexData"])
    fmt = "<u4" if m.get("m_IndexFormat", 0) == 1 else "<u2"
    idx = hexarr(m["m_IndexBuffer"], fmt).astype(np.int32)
    sub = m["m_SubMeshes"][0]
    step = 4 if fmt == "<u4" else 2
    idx = idx[sub["firstByte"] // step: sub["firstByte"] // step + sub["indexCount"]]
    binds = [np.array([[b[f"e{r}{c}"] for c in range(4)] for r in range(4)], np.float64) for b in m.get("m_BindPose") or []]
    skin = m.get("m_Skin") or []
    if skin:
        w = np.array([[s[f"weight[{k}]"] for k in range(4)] for s in skin], np.float64)
        bi = np.array([[s[f"boneIndex[{k}]"] for k in range(4)] for s in skin], np.int32)
    else:
        w = bi = None
    return ch[0].astype(np.float64), ch.get(3), idx, binds, w, bi


def material_texture(assets: Assets, guid: str):
    mat = assets.doc(guid)
    if not isinstance(mat, dict):
        return None, (1, 1, 1, 1)
    props = mat.get("m_SavedProperties", {})
    tex = (props.get("m_TexEnvs") or {}).get("_MainTex", {}).get("m_Texture", {}).get("guid")
    col = (props.get("m_Colors") or {}).get("_Color", {"r": 1, "g": 1, "b": 1, "a": 1})
    p = assets.path(tex) if tex else None
    return (str(p) if p else None), (col["r"], col["g"], col["b"], col["a"])


# ------------------------------------------------------------------ maths
def quat_mat(q):
    x, y, z, w = q
    n = math.sqrt(x * x + y * y + z * z + w * w) or 1
    x, y, z, w = x / n, y / n, z / n, w / n
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def euler_quat(e):
    """Unity Euler angles (degrees, applied Z then X then Y) to a quaternion."""
    def axis(ax, deg):
        h = math.radians(deg) / 2
        s = math.sin(h)
        return (s * ax[0], s * ax[1], s * ax[2], math.cos(h))

    def mul(a, b):
        ax, ay, az, aw = a
        bx, by, bz, bw = b
        return (aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx,
                aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz)
    qx, qy, qz = axis((1, 0, 0), e[0]), axis((0, 1, 0), e[1]), axis((0, 0, 1), e[2])
    return mul(mul(qy, qx), qz)


def trs(p, q, s):
    m = np.eye(4)
    m[:3, :3] = quat_mat(q) * np.array(s)[None, :]
    m[:3, 3] = p
    return m


# ------------------------------------------------------------------ rig
class Rig:
    def __init__(self, assets: Assets, prefab: Path, hide: set[str], animator: str | None = None):
        self.assets = assets
        D = load_docs(prefab)
        self.D = D
        self.tr = {k: v for k, v in D.items() if v["_type"] in ("Transform", "RectTransform")}
        self.go = {k: v for k, v in D.items() if v["_type"] == "GameObject"}
        go_tr = {v["m_GameObject"]["fileID"]: k for k, v in self.tr.items()}
        self.go_tr = go_tr
        anims = [v for v in D.values() if v["_type"] == "Animator"]
        if animator:
            anims = [v for v in anims if self.go[v["m_GameObject"]["fileID"]]["m_Name"] == animator]
            if not anims:
                raise SystemExit(f"no Animator on a GameObject called {animator!r}")
        anim = anims[0]
        self.anim_root = go_tr[anim["m_GameObject"]["fileID"]]
        root = next(k for k, v in self.tr.items() if v["m_Father"]["fileID"] == 0)
        self.root = root
        # path of every transform relative to the Animator, as clips address them
        self.path_of, self.by_path = {}, {}

        def walk(t, path):
            self.path_of[t] = path
            self.by_path[path] = t
            for c in self.tr[t]["m_Children"]:
                cid = c["fileID"]
                name = self.go[self.tr[cid]["m_GameObject"]["fileID"]]["m_Name"]
                walk(cid, f"{path}/{name}" if path else name)
        walk(self.anim_root, "")
        self.rend = []  # renderers under the Animator, in file order
        for k, v in D.items():
            if v["_type"] in ("SpriteRenderer", "MeshRenderer", "SkinnedMeshRenderer"):
                t = go_tr[v["m_GameObject"]["fileID"]]
                if t not in self.path_of:
                    continue
                name = self.go[v["m_GameObject"]["fileID"]]["m_Name"]
                if name in hide:
                    continue
                if v["_type"] == "SpriteRenderer":
                    # Puppet2D's bone, IK and control gizmos are sprites too; never part of the art
                    g = self.assets.path(v["m_Sprite"].get("guid", ""))
                    if g and g.stem in GIZMOS:
                        continue
                self.rend.append((k, t, v))
        self.mesh_filter = {v["m_GameObject"]["fileID"]: v for v in D.values() if v["_type"] == "MeshFilter"}
        # Puppet2D limb IK handles (two bones and an end joint, aimed at the handle)
        self.ik = []
        for v in D.values():
            if v["_type"] == "MonoBehaviour" and "topJointTransform" in v and v.get("numberIkBonesIndex", 0) == 0:
                ids = [v[k]["fileID"] for k in ("topJointTransform", "middleJointTransform", "bottomJointTransform")]
                h = go_tr[v["m_GameObject"]["fileID"]]
                if all(i in self.tr for i in ids) and v.get("m_Enabled", 1):
                    self.ik.append({"handle": h, "joints": ids, "flip": v.get("Flip", 0)})
        if self.ik:  # which way each knee bends in the rest pose
            W = self.world(self.base_state(), solve=False)
            for ik in self.ik:
                T, M, B = (W[j][0][:2, 3] for j in ik["joints"])
                c = float((B - T)[0] * (M - T)[1] - (B - T)[1] * (M - T)[0])
                ik["side"] = 1.0 if c >= 0 else -1.0

    def base_state(self):
        st = {"pos": {}, "rot": {}, "scl": {}, "active": {}, "enabled": {}, "sprite": {}, "flipx": {}, "flipy": {},
              "color": {}, "ikflip": {ik["handle"]: ik["flip"] for ik in getattr(self, "ik", [])}}
        for t, v in self.tr.items():
            p, q, s = v["m_LocalPosition"], v["m_LocalRotation"], v["m_LocalScale"]
            st["pos"][t] = (p["x"], p["y"], p["z"])
            st["rot"][t] = (q["x"], q["y"], q["z"], q["w"])
            st["scl"][t] = (s["x"], s["y"], s["z"])
            st["active"][t] = bool(self.go[v["m_GameObject"]["fileID"]]["m_IsActive"])
        for k, t, v in self.rend:
            st["enabled"][k] = bool(v["m_Enabled"])
            if v["_type"] == "SpriteRenderer":
                st["sprite"][k] = v["m_Sprite"].get("guid")
                st["flipx"][k] = bool(v.get("m_FlipX"))
                st["flipy"][k] = bool(v.get("m_FlipY"))
                c = v["m_Color"]
                st["color"][k] = [c["r"], c["g"], c["b"], c["a"]]
        return st

    def renderer_at(self, path: str, class_id: int):
        t = self.by_path.get(path)
        if t is None:
            return None
        want = {212: "SpriteRenderer", 23: "MeshRenderer", 137: "SkinnedMeshRenderer"}.get(class_id)
        for k, tt, v in self.rend:
            if tt == t and v["_type"] == want:
                return k
        return None

    def world(self, st, solve=True):
        W = {}

        def walk(t, parent, active):
            v = self.tr[t]
            m = parent @ trs(st["pos"][t], st["rot"][t], st["scl"][t])
            a = active and st["active"][t]
            W[t] = (m, a)
            for c in v["m_Children"]:
                walk(c["fileID"], m, a)
        walk(self.root, np.eye(4), True)
        if solve:
            for ik in self.ik:
                for step in (0, 1):  # aim the upper bone, then the lower one
                    self._ik_step(st, W, ik, step)
                    W.clear()
                    walk(self.root, np.eye(4), True)
        return W

    def _ik_step(self, st, W, ik, step):
        """Two-bone IK in the XY plane, bending to the side the rest pose bends to."""
        top, mid, bot = ik["joints"]
        T, M, B = (W[j][0][:2, 3] for j in (top, mid, bot))
        P = W[ik["handle"]][0][:2, 3]
        a, b = np.linalg.norm(M - T), np.linalg.norm(B - M)
        if a < 1e-6 or b < 1e-6:
            return
        d = np.linalg.norm(P - T)
        d = min(max(d, abs(a - b) + 1e-5), a + b - 1e-5)
        dirn = (P - T) / (np.linalg.norm(P - T) or 1)
        side = ik["side"] * (1 if bool(st["ikflip"].get(ik["handle"], ik["flip"])) == bool(ik["flip"]) else -1)
        ang = math.acos(max(-1, min(1, (a * a + d * d - b * b) / (2 * a * d)))) * side
        c, s_ = math.cos(ang), math.sin(ang)
        Mn = T + a * np.array([c * dirn[0] - s_ * dirn[1], s_ * dirn[0] + c * dirn[1]])
        if step == 0:
            joint, frm, to = top, M - T, Mn - T
        else:
            joint, frm, to = mid, B - M, (T + d * dirn) - M
        delta = math.atan2(to[1], to[0]) - math.atan2(frm[1], frm[0])
        parent = self.tr[joint]["m_Father"]["fileID"]
        pm = W[parent][0] if parent in W else np.eye(4)
        delta *= 1 if np.linalg.det(pm[:2, :2]) >= 0 else -1
        h = delta / 2
        qz = (0.0, 0.0, math.sin(h), math.cos(h))
        x1, y1, z1, w1 = qz
        x2, y2, z2, w2 = st["rot"][joint]
        st["rot"][joint] = (w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
                            w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2)

    def draws(self, st):
        """Draw list for one pose: (sort key, texture, xy[n,2] world units, uv[n,2], indices, rgba)."""
        W = self.world(st)
        out = []
        for order, (k, t, v) in enumerate(self.rend):
            m, active = W[t]
            if not active or not st["enabled"][k]:
                continue
            col = [1.0, 1.0, 1.0, 1.0]
            if v["_type"] == "SpriteRenderer":
                sm = sprite_mesh(self.assets, st["sprite"][k] or "")
                if sm is None:
                    continue
                xy, uv, idx, tex = sm
                xy = xy.copy()
                if st["flipx"][k]:
                    xy[:, 0] *= -1
                if st["flipy"][k]:
                    xy[:, 1] *= -1
                col = list(st["color"][k])
                pts = np.c_[xy, np.zeros(len(xy)), np.ones(len(xy))] @ m.T
            else:
                mats = v.get("m_Materials") or []
                tex, mc = material_texture(self.assets, mats[0]["guid"]) if mats and mats[0].get("guid") else (None, (1, 1, 1, 1))
                if tex is None:
                    continue
                col = list(mc)
                if v["_type"] == "MeshRenderer":
                    mf = self.mesh_filter.get(v["m_GameObject"]["fileID"])
                    md = mesh_data(self.assets, mf["m_Mesh"].get("guid", "")) if mf else None
                    if md is None:
                        continue
                    pos, uv, idx, binds, w, bi = md
                    pts = np.c_[pos, np.ones(len(pos))] @ m.T
                else:
                    md = mesh_data(self.assets, v["m_Mesh"].get("guid", ""))
                    if md is None:
                        continue
                    pos, uv, idx, binds, w, bi = md
                    bones = [b["fileID"] for b in v["m_Bones"]]
                    hom = np.c_[pos, np.ones(len(pos))]
                    if w is None or not binds:
                        pts = hom @ m.T
                    else:
                        skin = np.stack([W[b][0] @ binds[i] if b in W else m for i, b in enumerate(bones)])
                        pts = np.zeros_like(hom)
                        for j in range(4):
                            pts += w[:, j:j + 1] * np.einsum("nij,nj->ni", skin[bi[:, j]], hom)
                if uv is None:
                    continue
            z = float(pts[:, 2].mean()) if len(pts) else 0.0
            key = (v.get("m_SortingLayer", 0), v.get("m_SortingOrder", 0), -z, order)
            out.append((key, tex, pts[:, :2].astype(np.float32), np.asarray(uv, np.float32), idx, col))
        out.sort(key=lambda d: d[0])
        return out


GIZMOS = {"Bone", "BoneJoint", "BoneNoJoint", "BoneScaled", "IKControl", "VertexHandle", "ffdBone",
          "parentControl", "splineControl", "splineMiddleControl", "OrientControl", "orientControl"}


# ------------------------------------------------------------------ clips
class Clip:
    def __init__(self, path: Path):
        c = next(iter(load_docs(path).values()))
        self.name = c["m_Name"]
        self.length = float(c["m_AnimationClipSettings"]["m_StopTime"])
        self.curves = []  # (kind, path, attribute/classID, times, values)

        def keys(curve, vec):
            ks = curve["m_Curve"]
            ts = np.array([k["time"] for k in ks], np.float64)
            if vec == 4:
                vs = np.array([[k["value"][a] for a in "xyzw"] for k in ks], np.float64)
            elif vec == 3:
                vs = np.array([[k["value"][a] for a in "xyz"] for k in ks], np.float64)
            else:
                vs = np.array([k["value"] for k in ks], np.float64)
            return ts, vs
        for e in c.get("m_RotationCurves") or []:
            self.curves.append(("rot", e["path"], None, *keys(e["curve"], 4)))
        for e in c.get("m_EulerCurves") or []:
            self.curves.append(("euler", e["path"], None, *keys(e["curve"], 3)))
        for e in c.get("m_PositionCurves") or []:
            self.curves.append(("pos", e["path"], None, *keys(e["curve"], 3)))
        for e in c.get("m_ScaleCurves") or []:
            self.curves.append(("scl", e["path"], None, *keys(e["curve"], 3)))
        for e in c.get("m_FloatCurves") or []:
            self.curves.append(("float", e["path"], (e["attribute"], e["classID"]), *keys(e["curve"], 1)))
        for e in c.get("m_PPtrCurves") or []:
            ts = np.array([k["time"] for k in e["curve"]], np.float64)
            vs = [k["value"].get("guid") for k in e["curve"]]
            self.curves.append(("pptr", e["path"], (e["attribute"], e["classID"]), ts, vs))

    @staticmethod
    def sample(ts, vs, t, step=False):
        i = bisect.bisect_right(ts, t + 1e-6) - 1
        if i < 0:
            return vs[0]
        if step or i >= len(ts) - 1:
            return vs[i]
        a, b = ts[i], ts[i + 1]
        u = 0 if b <= a else (t - a) / (b - a)
        return vs[i] * (1 - u) + vs[i + 1] * u

    def apply(self, rig: Rig, st, t):
        for kind, path, attr, ts, vs in self.curves:
            tr = rig.by_path.get(path)
            if kind in ("rot", "pos", "scl", "euler"):
                if tr is None:
                    continue
                v = self.sample(ts, vs, t)
                if kind == "rot":
                    st["rot"][tr] = tuple(v)
                elif kind == "euler":
                    st["rot"][tr] = euler_quat(v)
                else:
                    st[kind][tr] = tuple(v)
            elif kind == "float":
                name, cls = attr
                v = float(self.sample(ts, vs, t, step=name in ("m_IsActive", "m_Enabled", "m_FlipX", "m_FlipY", "Flip")))
                if name == "m_IsActive" and tr is not None:
                    st["active"][tr] = v > 0.5
                    continue
                if cls == 114 and name == "Flip" and tr is not None:
                    st["ikflip"][tr] = v
                    continue
                k = rig.renderer_at(path, cls)
                if k is None:
                    continue
                if name == "m_Enabled":
                    st["enabled"][k] = v > 0.5
                elif name == "m_FlipX":
                    st["flipx"][k] = v > 0.5
                elif name == "m_FlipY":
                    st["flipy"][k] = v > 0.5
                elif name.startswith("m_Color."):
                    st["color"][k]["rgba".index(name[-1])] = v
            elif kind == "pptr":
                name, cls = attr
                k = rig.renderer_at(path, cls)
                if k is not None and name == "m_Sprite":
                    st["sprite"][k] = self.sample(ts, vs, t, step=True)


# ------------------------------------------------------------------ drawing
PAGE = """<!doctype html><html><body style="margin:0;background:transparent">
<canvas id="c" width="16" height="16"></canvas></body></html>"""

JS_SETUP = r"""
async ({images, w, h}) => {
  const canvas = document.getElementById('c'); canvas.width = w; canvas.height = h;
  const gl = canvas.getContext('webgl', {alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true});
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const vs = `attribute vec2 p; attribute vec2 t; uniform vec2 res; varying vec2 v;
    void main(){ v = t; gl_Position = vec4(p.x / res.x * 2.0 - 1.0, 1.0 - p.y / res.y * 2.0, 0, 1); }`;
  const fs = `precision mediump float; varying vec2 v; uniform sampler2D s; uniform vec4 col;
    void main(){ vec4 c = texture2D(s, v); gl_FragColor = c * col; }`;
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog); gl.useProgram(prog);
  const tex = [];
  for (const url of images) {
    const img = new Image(); img.src = url; await img.decode();
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    tex.push(t);
  }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.viewport(0, 0, w, h);
  window.__r = {gl, prog, tex, w, h, buf: gl.createBuffer(), ibuf: gl.createBuffer()};
  return tex.length;
}
"""

JS_FRAME = r"""
(draws) => {
  const {gl, prog, tex, w, h, buf, ibuf} = window.__r;
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(gl.getUniformLocation(prog, 'res'), w, h);
  const pl = gl.getAttribLocation(prog, 'p'), tl = gl.getAttribLocation(prog, 't');
  for (const [ti, verts, idx, col] of draws) {
    gl.bindTexture(gl.TEXTURE_2D, tex[ti]);
    gl.uniform4f(gl.getUniformLocation(prog, 'col'), col[0] * col[3], col[1] * col[3], col[2] * col[3], col[3]);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STREAM_DRAW);
    gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(tl); gl.vertexAttribPointer(tl, 2, gl.FLOAT, false, 16, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STREAM_DRAW);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
  }
  return gl.canvas.toDataURL('image/png');
}
"""


def render(rig: Rig, parts, fps: float, ppu: float, page, out: Path, name: str, spec: str, pre=None):
    # every frame's pose first, for one shared canvas
    poses = []
    for clip, reverse in parts:
        n = max(1, round(clip.length * fps))
        for j in range(n):
            t = (n - 1 - j if reverse else j) / fps
            st = rig.base_state()
            if pre is not None:  # what the state before left behind (Animator states without Write Defaults)
                pre[0].apply(rig, st, pre[1])
            for k, t_, v in rig.rend:
                if v["_type"] == "SpriteRenderer" and rig.go[v["m_GameObject"]["fileID"]]["m_Name"] in rig.opaque:
                    st["color"][k][3] = 1.0
            clip.apply(rig, st, min(t, clip.length))
            poses.append(rig.draws(st))
    allxy = np.concatenate([d[2] for p in poses for d in p]) if any(poses) else np.zeros((1, 2))
    minx, miny = (float(v) for v in allxy.min(0))
    maxx, maxy = (float(v) for v in allxy.max(0))
    pad = 8
    w = int(math.ceil((maxx - minx) * ppu)) + 2 * pad
    h = int(math.ceil((maxy - miny) * ppu)) + 2 * pad
    texs = sorted({d[1] for p in poses for d in p})
    tix = {t: i for i, t in enumerate(texs)}
    images = ["data:image/png;base64," + base64.b64encode(Path(t).read_bytes()).decode() for t in texs]
    page.evaluate(JS_SETUP, {"images": images, "w": w, "h": h})
    frames = []
    for p in poses:
        draws = []
        for _, tex, xy, uv, idx, col in p:
            px = (xy[:, 0] - minx) * ppu + pad
            py = (maxy - xy[:, 1]) * ppu + pad
            verts = np.c_[px, py, uv[:, 0], 1 - uv[:, 1]].astype(np.float32).ravel()
            draws.append([tix[tex], np.round(verts, 3).tolist(), idx.tolist(), col])
        url = page.evaluate(JS_FRAME, draws)
        frames.append(Image.open(io.BytesIO(base64.b64decode(url.split(",", 1)[1]))).convert("RGBA"))
    ms = round(1000 / fps)
    frames[0].save(out / f"{name}.webp", "WEBP", save_all=True, append_images=frames[1:],
                   duration=[ms] * len(frames), loop=0, lossless=True, method=4)
    (out / f"{name}.json").write_text(json.dumps({
        "prefab": rig_name(rig), "animation": spec, "fps": fps, "frames": len(frames), "size": [w, h],
        "origin": [round(pad - minx * ppu, 1), round(pad + maxy * ppu, 1)], "ppu": ppu}, indent=1, ensure_ascii=False) + "\n")
    print(f"{name}: {len(frames)} frames, {w}x{h}", flush=True)


def rig_name(rig: Rig) -> str:
    return rig.go[rig.tr[rig.root]["m_GameObject"]["fileID"]]["m_Name"]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("assets", type=Path)
    ap.add_argument("prefab")
    ap.add_argument("out", type=Path)
    ap.add_argument("clips", nargs="+")
    ap.add_argument("--fps", type=float, default=30)
    ap.add_argument("--ppu", type=float, default=100, help="output pixels per Unity unit")
    ap.add_argument("--hide", default="", help="comma-separated GameObject names to leave out")
    ap.add_argument("--opaque", default="", help="comma-separated sprite GameObjects to show at full alpha before "
                                                   "the clip applies (variants a clip only switches on and off)")
    ap.add_argument("--pre", help="CLIP@SECONDS applied before every frame, for clips that rely on values an "
                                  "earlier state left behind")
    ap.add_argument("--animator", help="name of the GameObject whose Animator plays the clips (prefabs with several)")
    ap.add_argument("--guids", type=Path, help="JSON {guid: path} to use instead of scanning .meta files")
    a = ap.parse_args()
    assets = Assets(a.assets, a.guids)
    rig = Rig(assets, a.assets / a.prefab, {s for s in a.hide.split(",") if s}, a.animator)
    rig.opaque = {s for s in a.opaque.split(",") if s}
    a.out.mkdir(parents=True, exist_ok=True)
    clips: dict[str, Clip] = {}
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"),
                                    args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page()
        page.set_content(PAGE)
        for item in a.clips:
            spec, _, name = item.partition("=")
            parts = []
            for x in spec.split("+"):
                key = x.rstrip("~")
                if key not in clips:
                    clips[key] = Clip(a.assets / "AnimationClip" / f"{key}.anim")
                parts.append((clips[key], x.endswith("~")))
            pre = None
            if a.pre:
                pc, _, pt = a.pre.partition("@")
                pre = (Clip(a.assets / "AnimationClip" / f"{pc}.anim"), float(pt or 0))
            render(rig, parts, a.fps, a.ppu, page, a.out, name or spec.replace("~", "-rev").replace("+", "_"), spec, pre)
        browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
