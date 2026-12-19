#!/usr/bin/env python3
"""Builds public/audio from Lobotomy Corporation's own sound files.

    python3 tools/audio/lobcorp.py path/to/Audio_SFX       needs numpy and ffmpeg

Every sound the game plays (see SOUNDS in src/game/audio.ts) is cut from one of the
game's .ogg files: trimmed, faded, peak-normalised and encoded as mono mp3. The two
music loops are cut a whole number of bars long, at the start point where the music
around the seam matches best, and crossfaded there. Like tools/audio/build.py, each loop
is written with PAD seconds of its end in front and of its start behind, and the loop
points go to src/data/loops.json, so the player loops seamlessly whatever delay the mp3
encoder adds. tools/audio/build.py still synthesises the old placeholder sounds.
"""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

SR = 44100
PAD = 0.25
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "audio"

# name: (file, start s, longest s). Moves first, then battle events.
SFX = {
    "peck": ("SmallBird_Hit.ogg", 0, 0.4),                # Punishing Bird: Peck
    "snap": ("SmallBird_Open.ogg", 0, 0.9),               # Punishing Bird: Counter Peck
    "ring": ("matchgirl_ability.ogg", 0.25, 1.4),         # Scorched Girl winds up
    "boom": ("matchgirl_ability_damage.ogg", 0, 1.5),     # Scorched Girl: Pyroclastic Detonation
    "shot": ("Freischutz_Shoot.ogg", 0, 2.2),             # Der Freischütz: Magic Bullet
    "shove": ("fist1.ogg", 0, 0.4),                       # Der Freischütz: Recoil
    "paper": ("Butterfly_Attack.ogg", 0, 1.6),            # Funeral: Funeral Procession
    "chain": ("RedHood_Atk1.ogg", 0, 1.0),                # Little Red: Bloodhound Slash
    "slam": ("RedHood_Atk_Power.ogg", 0, 1.2),            # Little Red: Hunt's End
    "stab": ("Wolf_Scratch.ogg", 0, 0.9),                 # Bad Wolf: Frenzy
    "jingle": ("Wolf_Howl.ogg", 0, 2.6),                  # Bad Wolf: Howl
    "click": ("MagicalGirl_Atk.ogg", 0, 1.3),             # Queen of Hatred: Justice Beam
    "beam": ("MagicalGirl_Snake_Cast2.ogg", 0, 2.4),      # Queen of Hatred: Magical Girl's Judgment
    "blink": ("MagicalGirl_Teleport.ogg", 0, 1.4),        # Queen of Hatred teleports
    "transform": ("MagicalGirl_Transform1.ogg", 0, 2.2),  # Queen of Hatred turns
    "lullaby": ("Bigbird_Attract.ogg", 0, 1.3),           # Big Bird: Hypnotic Gaze
    "lid": ("BossBird_Ulti_Mouth.ogg", 0, 1.4),           # Big Bird: Devouring Bite
    "fare": ("LongBird_Down.ogg", 0, 1.8),                # Judgement Bird: Weight of Sin
    "consume": ("Danggo_Lv1_Atk1.ogg", 0, 1.0),           # Mountain stage 1: Consume
    "devour": ("Danggo_Lv2.ogg", 0, 1.6),                 # Mountain stage 2: Mass Consumption
    "mass": ("Danggo_Lv3_Atk.ogg", 0, 1.8),               # Mountain stage 3: Smiling Mass
    "gulp": ("fetus_eating_01.ogg", 0, 0.9),              # Mountain eats a body
    "grow": ("Danggo_LevelUp.ogg", 0, 1.9),               # Mountain grows
    "bash": ("NullThing_ver1_Hit01.ogg", 0, 0.6),         # Nothing There: First Encounter
    "bow": ("Nullthing_Attack2.ogg", 0, 1.6),             # Nothing There: Goodbye
    "pluck": ("Nullthing_Attack1.ogg", 0, 1.1),           # Nothing There: Mimicry Strike
    "hatch": ("Nullthing_Hatch.ogg", 0, 2.6),             # Nothing There changes form
    "pulse": ("blueStar.ogg", 0, 2.6),                    # Blue Star: Blue Star Pulse
    "poke": ("BlueStar_Atk.ogg", 0, 1.5),                 # Blue Star: Starfall Tendril
    "slap": ("fist2.ogg", 0, 0.4),                        # Clerk: Damp slap
    "squeak": ("smashHit.ogg", 0, 0.3),                   # a Clerk goes down
    "fall": ("Death_MiniMonsterVOX_-005.ogg", 0, 1.3),    # an Abnormality is suppressed
    "rage": ("Gebura_Phase2_Change.ogg", 0, 1.7),         # someone flies into a rage
    "start": ("AgentWarning.ogg", 0, 0.6),                # the breach starts
    "win": ("Binah_ClearAll.ogg", 0, 2.2),                # the breach is over
}

# name: (file, search window s, bars, beats per minute, beats per bar)
MUSIC = {
    "last-train": ("emergency01_mast.ogg", (70, 118), 24, 92.3, 4),   # First Trumpet theme, during fights
    "evacuate": ("emergency03_mast.ogg", (60, 184), 28, 143.6, 4),    # Third Trumpet theme
}
SIREN = ("alarm.ogg", 0.0, 3.2, 0.4)  # file, start, loop length, crossfade


def load(path: Path, sr: int = SR) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def norm(x: np.ndarray, peak: float = 0.89) -> np.ndarray:
    m = np.abs(x).max()
    return x * (peak / m) if m > 0 else x


def encode(name: str, x: np.ndarray, kbps: int) -> int:
    with tempfile.TemporaryDirectory() as d:
        tmp = Path(d) / "x.wav"
        with wave.open(str(tmp), "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp), "-b:a", f"{kbps}k", str(OUT / f"{name}.mp3")], check=True)
    return (OUT / f"{name}.mp3").stat().st_size


def cut(x: np.ndarray, start: float, longest: float) -> np.ndarray:
    a = int(start * SR)
    y = x[a:a + int(longest * SR)].copy()
    # drop trailing near-silence, then fade the end so a cut never clicks
    loud = np.nonzero(np.abs(y) > 0.01 * np.abs(y).max())[0]
    if len(loud):
        y = y[:min(len(y), loud[-1] + int(0.05 * SR))]
    fade = min(len(y) // 3, int((0.25 if len(y) > SR else 0.04) * SR))
    y[:64] *= np.linspace(0, 1, 64)
    if fade > 0:
        y[-fade:] *= np.linspace(1, 0, fade) ** 2
    return y


def spectra(x: np.ndarray, sr: int, hop: int = 1024, n: int = 2048) -> np.ndarray:
    fr = np.lib.stride_tricks.sliding_window_view(x, n)[::hop] * np.hanning(n)
    S = np.log1p(np.abs(np.fft.rfft(fr, axis=1))[:, :256] * 20)
    return S / (np.linalg.norm(S, axis=1, keepdims=True) + 1e-9)


def music_loop(x: np.ndarray, window: tuple[float, float], bars: int, bpm: float, per_bar: int) -> tuple[np.ndarray, float, float]:
    """A loop a whole number of bars long, starting where the seam sounds most alike."""
    beat = 60 / bpm
    L = bars * per_bar * beat
    sr2 = 11025
    small = x[::SR // sr2] if SR % sr2 == 0 else x
    S, hop = spectra(small, sr2), 1024 / sr2
    span = int(3 / hop)  # compare 3 s of music before each side of the seam
    best, best_a = -1.0, window[0]
    a = window[0]
    while a <= window[1]:
        i, j = int(a / hop), int((a + L) / hop)
        if i - span >= 0 and j < len(S):
            score = float((S[i - span:i] * S[j - span:j]).sum(axis=1).mean())
            if score > best:
                best, best_a = score, a
        a += beat
    s, n = int(best_a * SR), int(L * SR)
    c = int(0.5 * SR)
    body = x[s:s + n].copy()
    t = np.linspace(0, np.pi / 2, c)
    body[:c] = x[s:s + c] * np.sin(t) + x[s + n:s + n + c] * np.cos(t)  # equal-power crossfade at the seam
    return body, best_a, best


def main() -> int:
    if len(sys.argv) < 2:
        print("usage: npm run audio -- path/to/Audio_SFX   (the game's .ogg sound files)")
        return 2
    src = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for name, (f, start, longest) in SFX.items():
        y = norm(cut(load(src / f), start, longest))
        total += encode(name, y, 64)
    loops = {}
    for name, (f, window, bars, bpm, per_bar) in MUSIC.items():
        body, at, score = music_loop(load(src / f), window, bars, bpm, per_bar)
        body = norm(body, 0.88)
        p = int(PAD * SR)
        loops[name] = {"start": PAD, "length": len(body) / SR}
        total += encode(name, np.concatenate([body[-p:], body, body[:p]]), 96)
        print(f"{name}: {f} from {at:.2f}s, {len(body) / SR:.2f}s loop, seam match {score:.3f}")
    f, start, length, xf = SIREN
    x = load(src / f)
    s, n, c = int(start * SR), int(length * SR), int(xf * SR)
    body = x[s:s + n].copy()
    t = np.linspace(0, np.pi / 2, c)
    body[:c] = x[s:s + c] * np.sin(t) + x[s + n:s + n + c] * np.cos(t)
    body = norm(body, 0.85)
    p = int(PAD * SR)
    loops["siren"] = {"start": PAD, "length": len(body) / SR}
    total += encode("siren", np.concatenate([body[-p:], body, body[:p]]), 64)
    order = ["siren", "last-train", "evacuate"]
    (ROOT / "src" / "data" / "loops.json").write_text(json.dumps({k: loops[k] for k in order}, indent=2) + "\n")
    keep = set(SFX) | set(loops)
    for old in OUT.glob("*.mp3"):
        if old.stem not in keep:
            old.unlink()
    print(f"{len(list(OUT.glob('*.mp3')))} files, {total / 1048576:.2f} MB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
