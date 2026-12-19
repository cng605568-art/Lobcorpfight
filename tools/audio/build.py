#!/usr/bin/env python3
"""Synthesises the original placeholder sounds from scratch and encodes them to mp3.

The game now uses Lobotomy Corporation's own sounds (tools/audio/lobcorp.py, npm run audio);
these older synthesised sounds use the earlier sound names.

    python3 tools/audio/build.py          needs numpy, scipy and ffmpeg

Music loops are written with a little of the loop's end in front and a little of
its start behind (PAD seconds each side), so the player can loop the middle part
seamlessly whatever delay the mp3 encoder adds. See src/game/audio.ts.
"""
import json, pathlib, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
PAD = 0.25
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "audio"
rng = np.random.default_rng(7)

# ---------------------------------------------------------------- building blocks
def T(d): return np.arange(int(d * SR)) / SR
def filt(x, kind, f, order=2):
    return sosfilt(butter(order, np.clip(np.atleast_1d(f) / (SR / 2), 1e-4, 0.99).squeeze(), kind, output="sos"), x)
def lp(x, f, o=2): return filt(x, "low", f, o)
def hp(x, f, o=2): return filt(x, "high", f, o)
def bp(x, a, b, o=2): return filt(x, "band", np.array([a, b]), o)
def noise(d): return rng.uniform(-1, 1, int(d * SR))
def env(d, a=0.002, k=6.0):
    t = T(d); return np.minimum(1, t / a) * np.exp(-k * t) * np.minimum(1, (d - t) / 0.008)
def sweep(d, f0, f1, shape="sin", curve=1.0):
    t = T(d); f = f0 * (f1 / f0) ** ((t / d) ** curve); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph)
    return s if shape == "sin" else np.sign(s) * 0.6 if shape == "sq" else (2 * ((ph / (2 * np.pi)) % 1) - 1) if shape == "saw" else 2 / np.pi * np.arcsin(s)
def tone(f, d, partials, k=4.0, a=0.002):
    t = T(d); s = sum(g * np.sin(2 * np.pi * f * m * t) * np.exp(-k * (1 + 0.5 * i) * t) for i, (m, g) in enumerate(partials))
    return s * np.minimum(1, t / a) * np.minimum(1, (d - t) / 0.01)
def sat(x, g=2.0): return np.tanh(x * g) / np.tanh(g)
def mix(d, *parts):
    out = np.zeros(int(d * SR))
    for at, s, g in parts:
        i = int(at * SR); s = s[: max(0, len(out) - i)]; out[i:i + len(s)] += s * g
    return out
def room(x, wet=0.25, size=0.09):
    """Cheap tiled-station echo."""
    out = np.concatenate([x, np.zeros(int(SR * 0.6))])
    for i, (d, g) in enumerate([(0.031, .6), (0.047, .5), (0.071, .42), (0.113, .33), (0.167, .25), (0.241, .18), (0.33, .12)]):
        n = int(d * SR * size / 0.09); out[n:n + len(x)] += lp(x, 4200 - i * 380) * g * wet
    return out
def norm(x, peak=0.9): return x / (np.max(np.abs(x)) + 1e-9) * peak
BELL = [(1, 1), (2.0, .5), (2.76, .45), (5.4, .22), (8.9, .1)]
GLASS = [(1, 1), (4, .35), (9.2, .12)]
def thump(f=70, d=0.3, g=1): return sweep(d, f * 2.6, f * 0.6, curve=0.35) * env(d, .001, 11) * g

# ---------------------------------------------------------------- effects
def fx():
    s = {}
    s["bite"] = room(mix(.16, (0, hp(noise(.03), 2500) * env(.03, .001, 60), .9), (.0, sweep(.09, 900, 260, "sq") * env(.09, .001, 30), .4), (.035, hp(noise(.03), 3200) * env(.03, .001, 70), .6)), .15)
    s["chomp"] = room(mix(.5, (0, thump(62, .35), 1.2), (0, sat(bp(noise(.12), 500, 3800) * env(.12, .001, 26), 3), .9), (.02, tone(1250, .3, BELL, 14), .28), (.05, hp(noise(.08), 3000) * env(.08, .001, 40), .4)), .3)
    ring = sum(np.roll(tone(f, 1.0, BELL, 1.2), n) for f, n in ((1870, 0), (2240, 900)))
    gate = 0.35 + 0.65 * (np.sin(2 * np.pi * 21 * T(1.0)) > 0)
    s["ring"] = norm(ring * gate * np.linspace(.25, 1, len(ring)) ** 1.4)
    s["boom"] = room(mix(1.1, (0, thump(48, .9), 1.4), (0, sat(lp(noise(.9), 1500) * env(.9, .001, 5), 4), .9), (0, hp(noise(.12), 2500) * env(.12, .001, 30), .6), (.03, tone(520, .8, BELL, 6), .25)), .5)
    s["shot"] = room(mix(.6, (0, hp(noise(.05), 1800) * env(.05, .001, 60), 1), (0, sweep(.4, 2600, 130, "tri", .4) * env(.4, .001, 10), .9), (0, thump(90, .25), .8), (.02, bp(noise(.3), 1800, 5200) * env(.3, .004, 12), .3)), .5)
    s["paper"] = mix(.2, (0, bp(noise(.16), 2200, 8500) * env(.16, .02, 22), 1), (0, sweep(.13, 520, 1300) * env(.13, .02, 20), .2))
    s["chain"] = room(mix(.5, *[(i * .034 + rng.uniform(0, .012), tone(1500 + rng.uniform(-500, 1300), .12, BELL, 32), .5) for i in range(7)], (.2, thump(66, .28), 1.3), (.2, sat(bp(noise(.1), 300, 2600) * env(.1, .001, 30), 3), .7)), .25)
    s["slam"] = room(mix(.8, (0, thump(44, .6), 1.5), (0, sat(lp(noise(.35), 1100) * env(.35, .001, 11), 4), .9), (.01, tone(310, .5, BELL, 9), .35)), .45)
    s["stab"] = room(mix(.22, (0, hp(noise(.07), 3500) * env(.07, .006, 42), .7), (.015, tone(2350, .18, BELL, 24), .5), (.01, sweep(.07, 1600, 420, "tri") * env(.07, .001, 30), .5)), .18)
    s["jingle"] = room(mix(.7, *[(i * .052, tone(f, .3, BELL, 14), .5) for i, f in enumerate([2093, 2637, 3136, 2794, 3520, 3136, 4186])]), .3)
    s["click"] = room(mix(.3, (0, hp(noise(.012), 1500) * env(.012, .0005, 150), 1), (.055, bp(noise(.03), 700, 4200) * env(.03, .001, 70), 1), (.06, thump(140, .09), .7), (.1, sweep(.18, 1500, 520, "tri") * env(.18, .002, 18), .35)), .25)
    t = T(1.5); e = np.minimum(1, t / .05) * np.minimum(1, (1.5 - t) / .25)
    s["beam"] = norm(sat((sweep(1.5, 110, 116, "saw") + sweep(1.5, 164, 172, "saw") * .7 + sweep(1.5, 221, 232, "saw") * .5 + hp(noise(1.5), 3000) * .5) * e * (0.8 + .2 * np.sin(2 * np.pi * 17 * t)), 1.6))
    s["blink"] = mix(.3, (0, sweep(.24, 300, 2600, "tri", .6) * env(.24, .02, 9), .7), (.1, hp(noise(.14), 4200) * env(.14, .02, 18), .4))
    notes = [(0, 1318.5), (.17, 1568), (.34, 1975.5), (.51, 1760), (.72, 1568), (.93, 1318.5)]
    s["lullaby"] = room(mix(1.6, *[(a, tone(f, .8, GLASS, 5), .6) for a, f in notes], *[(a + .006, tone(f * 1.006, .7, GLASS, 6), .25) for a, f in notes]), .5)
    s["lid"] = room(mix(.55, (0, thump(84, .35), 1.2), (0, sat(bp(noise(.06), 400, 3000) * env(.06, .001, 45), 3), 1), (.03, tone(1318, .45, GLASS, 9), .25), (.05, tone(1400, .4, GLASS, 9), .18)), .3)
    s["fare"] = room(mix(.6, (0, hp(noise(.1), 2600) * env(.1, .012, 34), .6), (.05, tone(1760, .5, BELL, 7), .7), (.12, tone(2217, .45, BELL, 7), .6)), .3)
    s["gulp"] = mix(.34, (0, sweep(.13, 190, 620, "sin", 1.6) * env(.13, .01, 9), 1), (.14, sweep(.15, 420, 95, "sin", .7) * env(.15, .005, 13), 1.1), (.14, lp(noise(.06), 900) * env(.06, .002, 40), .5))
    s["grow"] = room(mix(1.2, (0, sat(sweep(.8, 62, 240, "saw", 1.4) * env(.8, .1, 1.5), 2), .6), (.0, lp(noise(.7), 1400) * np.linspace(0, 1, int(.7 * SR)) ** 2, .5), (.72, thump(50, .45), 1.5), (.72, sat(bp(noise(.2), 300, 3200) * env(.2, .001, 18), 3), .8)), .4)
    s["wood"] = room(mix(.35, (0, tone(196, .3, [(1, 1), (2.3, .6), (3.9, .3)], 18), 1), (0, bp(noise(.03), 600, 3000) * env(.03, .001, 70), .8), (0, thump(80, .2), .8)), .3)
    def bowed(f, d, k): 
        t = T(d); v = f * (1 + .006 * np.sin(2 * np.pi * 6 * t)); ph = np.cumsum(v) / SR
        return lp(2 * (ph % 1) - 1, 3200) * np.minimum(1, t / .02) * np.exp(-k * t)
    s["bow"] = room(mix(1.1, (0, bowed(73.4, .9, 3.5), .9), (0, bowed(110.8, .8, 4), .7), (0, bowed(155.6, .7, 5), .5), (.0, hp(noise(.25), 2200) * env(.25, .004, 14), .7), (.02, thump(52, .5), 1.2)), .45)
    s["pluck"] = room(mix(.5, (0, tone(293.7, .45, [(1, 1), (2, .5), (3, .34), (4, .2), (5, .1)], 9), 1), (0, hp(noise(.012), 2000) * env(.012, .0005, 120), .5)), .3)
    st = noise(1.3); t = T(1.3)
    s["pulse"] = room(norm(mix(1.3, (0, bp(st, 600, 6500) * np.exp(-3.2 * t) * (0.55 + .45 * np.sign(np.sin(2 * np.pi * 31 * t))), .8), (0, sweep(1.2, 1900, 180, "sq", .5) * env(1.2, .002, 4), .28), (0, thump(40, .8), 1.3))), .45)
    s["poke"] = mix(.25, (0, sweep(.1, 2400, 700, "tri") * env(.1, .001, 26), .7), (.02, tone(2900, .2, BELL, 20), .35), (.03, hp(noise(.04), 3000) * env(.04, .001, 50), .5))
    s["squeak"] = mix(.12, (0, sweep(.1, 900, 1500, "tri", .6) * env(.1, .008, 18), .8))
    s["fall"] = room(mix(.9, (0, sweep(.35, 420, 90, "tri", .8) * env(.35, .004, 5), .6), (.36, thump(58, .4), 1.3), (.36, sat(lp(noise(.14), 1800) * env(.14, .001, 24), 3), .8), (.56, thump(70, .2), .6), (.7, tone(1046, .2, BELL, 18), .12)), .35)
    s["rage"] = room(mix(.8, (0, sat(sweep(.6, 90, 210, "saw", .7) * env(.6, .05, 3), 3), .8), (.0, sat(sweep(.6, 134, 318, "saw", .7) * env(.6, .05, 3), 3), .5), (.0, bp(noise(.5), 400, 2600) * env(.5, .05, 5), .4)), .35)
    s["start"] = room(mix(1.4, (0, tone(392, 1.2, BELL, 3), .8), (.2, tone(523.3, 1.1, BELL, 3), .8)), .5)
    s["win"] = room(mix(2.0, *[(a, tone(f, 1.2, BELL, 3.4), .5) for a, f in ((0, 587.3), (.16, 698.5), (.32, 880), (.56, 1174.7))], (.56, tone(293.7, 1.4, [(1, 1), (2, .4), (3, .2)], 2.5), .7), (.56, thump(60, .4), .7)), .5)
    # two-tone klaxon, exactly two wails so it loops
    t = T(2.4); f = np.where((t % 1.2) < .6, 466, 349); f = lp(np.concatenate([f, f, f]), 30)[len(t):2 * len(t)]
    ph = 2 * np.pi * np.cumsum(f) / SR
    k = sat(np.sin(ph) + .5 * np.sin(2 * ph) + .35 * np.sin(3 * ph), 2.2)
    s["siren"] = norm(bp(k, 300, 3200), .8)
    return s

# ---------------------------------------------------------------- music
N = {n: i for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}; N.update(Bb=10, Eb=3, Ab=8)
def hz(name):
    return 440 * 2 ** ((N[name[:-1]] + 12 * (int(name[-1]) + 1) - 69) / 12)
class Loop:
    """Writes notes onto a circular tape, so tails wrap round to the start."""
    def __init__(s, bpm, bars): s.b = 60 / bpm; s.n = int(round(bars * 4 * s.b * SR)); s.x = np.zeros(s.n)
    def put(s, beat, snd, g):
        i = int(beat * s.b * SR) % s.n; idx = (np.arange(len(snd)) + i) % s.n; np.add.at(s.x, idx, snd * g)
def vibes(f, d): t = T(d); return (np.sin(2 * np.pi * f * t) + .28 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-9 * t) + .1 * np.sin(2 * np.pi * 10 * f * t) * np.exp(-20 * t)) * np.exp(-2.6 * t) * (1 + .25 * np.sin(2 * np.pi * 5.5 * t)) * np.minimum(1, t / .003) * np.minimum(1, (d - t) / .03)
def upright(f, d): t = T(d); return lp(sat(np.sin(2 * np.pi * f * t) + .5 * np.sin(4 * np.pi * f * t) * np.exp(-6 * t) + .25 * np.sin(6 * np.pi * f * t) * np.exp(-9 * t), 1.6), 1400) * np.exp(-3.2 * t) * np.minimum(1, t / .004) * np.minimum(1, (d - t) / .02)
def reed(f, d, cut=1800):
    t = T(d); s = sum(2 * ((f * m * t + p) % 1) - 1 for m, p in ((1, 0), (1.006, .3), (.5, .6)))
    return lp(s, cut) * np.minimum(1, t / .05) * np.minimum(1, (d - t) / .08)
def kick(): return thump(56, .28)
def snare(): return mix(.16, (0, hp(noise(.16), 1500) * env(.16, .001, 24), 1), (0, sweep(.1, 260, 170) * env(.1, .001, 26), .6))
def brush(d=.09): return hp(noise(d), 4500) * env(d, .008, 34)

CH = {"Dm": ("D2", "A2", ["D4", "F4", "A4"]), "Bb": ("Bb1", "F2", ["D4", "F4", "Bb4"]), "A7": ("A1", "E2", ["C#4", "E4", "G4"]), "F": ("F2", "C2", ["C4", "F4", "A4"]),
      "Gm": ("G1", "D2", ["D4", "G4", "Bb4"]), "C": ("C2", "G2", ["C4", "E4", "G4"]), "Eb": ("Eb2", "Bb1", ["Eb4", "G4", "Bb4"])}

def last_train():
    """Platform theme: wheels-on-track shuffle, upright bass, vibes."""
    bars = "Dm Dm Bb A7 Dm F Gm A7 Bb F Gm Dm Eb Bb A7 A7 Dm Dm Gm Gm Bb C A7 Dm".split()
    L = Loop(126, len(bars)); sw = 2 / 3
    tune = {0: [(0, "D5", 1), (1.5, "F5", .5), (2, "E5", .5), (2 + sw, "D5", .4), (3, "A4", 1)], 1: [(1, "D5", .5), (1 + sw, "E5", .4), (2, "F5", 1), (3, "A5", 1)],
            2: [(0, "Bb5", 1.5), (2, "A5", .5), (2 + sw, "F5", .5), (3, "D5", 1)], 3: [(0, "E5", 1), (1 + sw, "C#5", .5), (2, "A4", 2)],
            4: [(0, "D5", 1), (1.5, "F5", .5), (2, "A5", .5), (2 + sw, "G5", .4), (3, "F5", 1)], 5: [(0, "C6", 1.5), (2, "A5", .5), (3, "F5", 1)],
            6: [(0, "G5", 1), (1 + sw, "F5", .4), (2, "E5", .5), (2 + sw, "D5", .5), (3, "Bb4", 1)], 7: [(0, "C#5", 1), (1, "E5", 1), (2, "A5", 2)],
            8: [(0, "F5", 2), (2 + sw, "G5", .4), (3, "F5", 1)], 9: [(0, "C5", 2), (3, "A4", 1)], 10: [(0, "D5", 2), (2 + sw, "Eb5", .4), (3, "D5", 1)], 11: [(0, "A4", 3)],
            12: [(0, "G5", 2), (2 + sw, "Ab5", .4), (3, "G5", 1)], 13: [(0, "F5", 2), (3, "D5", 1)], 14: [(0, "E5", .6), (sw, "C#5", .5), (1 + sw, "E5", .5), (2, "G5", .6), (2 + sw, "E5", .5), (3 + sw, "A5", .5)], 15: [(1, "A5", .4), (2, "A5", .4), (3, "A5", .4)],
            16: [(0, "D6", 1), (1.5, "C6", .5), (2, "A5", 1), (3, "F5", 1)], 17: [(0 + sw, "D5", .5), (1 + sw, "F5", .5), (2 + sw, "A5", 1)], 18: [(0, "Bb5", 1), (1.5, "A5", .5), (2, "G5", 1), (3, "D5", 1)],
            19: [(sw, "Bb4", .5), (1 + sw, "D5", .5), (2 + sw, "G5", 1)], 20: [(0, "F5", .7), (sw, "D5", .4), (1 + sw, "F5", .5), (3, "Bb5", 1)], 21: [(0, "G5", .7), (sw, "E5", .4), (1 + sw, "G5", .5), (3, "C6", 1)], 22: [(0, "C#6", 1), (1 + sw, "A5", .5), (2, "G5", 1), (3, "E5", 1)], 23: [(0, "D5", 3)]}
    for b, ch in enumerate(bars):
        r, f5, tri = CH[ch]; o = b * 4
        for k, n in enumerate([r, f5, r, f5]): L.put(o + k, upright(hz(n), .55), .52)
        if b % 2: L.put(o + 3 + sw, upright(hz(r) * 2 ** (-1 / 12), .25), .4)
        for bt in (1, 2 + sw):
            for n in tri: L.put(o + bt, reed(hz(n), .24, 1500), .035)
        for k in range(4):
            L.put(o + k, brush(), .16); L.put(o + k + sw, brush(.06), .11)
            # wheels over rail joints: da-dum ... da-dum
            if k % 2 == 0: L.put(o + k, tone(176, .08, [(1, 1), (2.7, .5)], 42), .26); L.put(o + k + sw / 2, tone(148, .08, [(1, 1), (2.7, .5)], 42), .3)
        for k in (0, 2): L.put(o + k, kick(), .5)
        for k in (1, 3): L.put(o + k, snare(), .17)
        if b % 8 == 7:
            for k in range(3): L.put(o + 3 + k / 3, snare(), .12 + .05 * k)
        for at, n, d in tune.get(b, []): L.put(o + at, vibes(hz(n), min(2.2, d * L.b + .9)), .2)
    return L.x

def evacuate():
    """Alarm theme: same key, everything straightens out and runs."""
    bars = "Dm Dm Bb A7 Dm Dm Eb A7 Gm Gm Dm Dm Bb C A7 A7".split()
    L = Loop(152, len(bars))
    arp = [0, 1, 2, 1, 0, 2, 1, 2]
    lead = {0: [(0, "D5", .5), (.5, "D5", .5), (1.5, "F5", .5), (2, "E5", .5), (2.5, "D5", .5), (3, "A5", 1)], 2: [(0, "Bb5", 1), (1.5, "A5", .5), (2, "F5", 1), (3, "D5", 1)], 3: [(0, "C#5", 1), (1, "E5", 1), (2, "G5", 1), (3, "A5", 1)],
            4: [(0, "D6", 1.5), (1.5, "C6", .5), (2, "A5", 1), (3, "F5", 1)], 6: [(0, "Bb5", 1), (1, "G5", 1), (2, "Eb5", 2)], 7: [(0, "E5", .5), (.5, "G5", .5), (1, "A5", 1), (2, "C#6", 2)],
            8: [(0, "D6", 2), (2, "Bb5", 1), (3, "G5", 1)], 10: [(0, "A5", 2), (2, "F5", 1), (3, "D5", 1)], 12: [(0, "F5", 1), (1, "D5", 1), (2, "Bb5", 2)], 13: [(0, "G5", 1), (1, "E5", 1), (2, "C6", 2)], 14: [(0, "C#6", 1), (1, "A5", 1), (2, "G5", 1), (3, "E5", 1)], 15: [(0, "A5", .5), (1, "A5", .5), (2, "A5", .5), (2.5, "A5", .5), (3, "A5", .5), (3.5, "A5", .5)]}
    for b, ch in enumerate(bars):
        r, f5, tri = CH[ch]; o = b * 4
        for k in range(8):
            f = hz(r if k % 4 != 3 else f5) * (2 if k % 2 else 1); t = T(.2)
            L.put(o + k / 2, lp(sat(2 * ((f * t) % 1) - 1, 2), 900) * env(.2, .003, 9), .42)
            L.put(o + k / 2, vibes(hz(tri[arp[k]]) * 2, .35), .07)
            L.put(o + k / 2, brush(.05), .16 if k % 2 else .1)
        for k in (0, 1.5, 2, 2.75): L.put(o + k, kick(), .62)
        for k in (1, 3): L.put(o + k, snare(), .36)
        for n in tri: L.put(o, reed(hz(n), 4 * L.b * .96, 900), .028)
        if b % 4 == 3:
            for k in range(4): L.put(o + 3 + k / 4, snare(), .14 + .06 * k)
        for at, n, d in lead.get(b, []): L.put(o + at, reed(hz(n), d * L.b * .95 + .05, 2600), .085); L.put(o + at, vibes(hz(n), .7), .1)
    return L.x

# ---------------------------------------------------------------- write out
def encode(name, x, kbps, stereo=False):
    tmp = OUT / f"{name}.wav"
    if stereo:
        d = int(.011 * SR); side = np.roll(hp(x, 500), d) * .35; data = np.stack([x + side, x - side], 1)
    else: data = x[:, None]
    data = data / max(1.0, np.max(np.abs(data)) / .95)
    with wave.open(str(tmp), "wb") as w:
        w.setnchannels(data.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes((data * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp), "-b:a", f"{kbps}k", str(OUT / f"{name}.mp3")], check=True)
    tmp.unlink(); return (OUT / f"{name}.mp3").stat().st_size

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    loops, total = {}, 0
    for name, x in fx().items():
        if name == "siren":
            p = int(PAD * SR); loops[name] = {"start": PAD, "length": len(x) / SR}; x = np.concatenate([x[-p:], x, x[:p]]); total += encode(name, x, 96)
        else: total += encode(name, norm(x, .9), 96)
    for name, make in (("last-train", last_train), ("evacuate", evacuate)):
        x = norm(sat(norm(make(), 1.0), 1.15), .88); p = int(PAD * SR)
        loops[name] = {"start": PAD, "length": len(x) / SR}
        total += encode(name, np.concatenate([x[-p:], x, x[:p]]), 128, stereo=True)
    (ROOT / "src" / "data" / "loops.json").write_text(json.dumps(loops, indent=2) + "\n")
    print(f"{len(list(OUT.glob('*.mp3')))} files, {total / 1048576:.2f} MB", loops)
