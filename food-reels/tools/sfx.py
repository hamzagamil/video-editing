#!/usr/bin/env python3
"""Sound design for the reels.

Builds a stereo 48 kHz sound-effects track for each reel and muxes it into
out/reel_<name>.mp4 (the video stream is copied, not re-encoded):

  * real sizzle / crinkle from the source clips (only clips where the source
    audio is clean): band-passed above ~1 kHz so voices and room hum drop out,
    time-stretched to the clip speed, levelled per clip
  * synthesised SFX: whoosh on key transitions, pop on text labels,
    impact on the smash, sizzle bed where the footage has no usable audio,
    and a chime on the call-to-action

A separate stem is also written to out/reel_<name>_sfx.wav, so a
voiceover or music track can be mixed on top later.

Usage: python3 tools/sfx.py [smash|twister|waffle ...]
"""
import os, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build  # cut lists, sources, overlay timing

SR = 48000
OUT = build.OUT
RNG = np.random.default_rng(7)


# ------------------------------------------------------------------ helpers
def db(x):
    return 10 ** (x / 20)


def onepole_lp(x, fc):
    """One-pole low-pass, fc can be a scalar or a per-sample array."""
    fc = np.broadcast_to(np.asarray(fc, dtype=np.float64), x.shape[:1])
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x)
    acc = np.zeros(x.shape[1:]) if x.ndim > 1 else 0.0
    for i in range(len(x)):
        acc = (1 - a[i]) * x[i] + a[i] * acc
        y[i] = acc
    return y


def lp(x, fc, order=2):
    for _ in range(order):
        x = onepole_lp(x, fc)
    return x


def hp(x, fc, order=2):
    return x - lp(x, fc, order)


def stereo(m, pan=0.0):
    """mono -> stereo with constant-power pan (-1 left .. 1 right); pan may be an array."""
    pan = np.broadcast_to(np.asarray(pan, dtype=np.float64), m.shape)
    th = (pan + 1) * np.pi / 4
    return np.stack([m * np.cos(th), m * np.sin(th)], axis=1)


def load(path, start=None, dur=None, af=None):
    cmd = ["ffmpeg", "-v", "error"]
    if start is not None:
        cmd += ["-ss", f"{start:.3f}"]
    if dur is not None:
        cmd += ["-t", f"{dur:.3f}"]
    cmd += ["-i", path, "-vn"]
    if af:
        cmd += ["-af", af]
    cmd += ["-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)


def rms(x):
    return float(np.sqrt(np.mean(x ** 2)) + 1e-12)


def edge_fade(x, fin=0.03, fout=0.05):
    n = len(x)
    a, b = min(n, int(fin * SR)), min(n, int(fout * SR))
    env = np.ones(n)
    if a:
        env[:a] = np.linspace(0, 1, a)
    if b:
        env[n - b:] *= np.linspace(1, 0, b)
    return x * env[:, None]


# ------------------------------------------------------------- synth library
def whoosh(dur=0.45, up=True):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    noise = RNG.standard_normal(n)
    # filter sweep: cutoff rises then falls, peaking at 70%
    k = 0.7 if up else 0.3
    shape = np.where(t < k, t / k, (1 - t) / (1 - k))
    fc = 300 + 5200 * shape ** 1.6
    m = lp(noise, fc, 2) - 0.6 * lp(noise, fc * 0.25, 1)
    env = np.sin(np.pi * np.clip(t, 0, 1)) ** 1.8
    m = m * env
    m /= np.max(np.abs(m)) + 1e-9
    return stereo(m * 0.9, pan=np.linspace(-0.6, 0.6, n))


def impact(dur=0.7):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 48 + 70 * np.exp(-t * 18)                    # pitch-dropping sub
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.5)
    thump = lp(RNG.standard_normal(n), 900, 2) * np.exp(-t * 28) * 2.2
    crack = hp(RNG.standard_normal(n), 2500, 1) * np.exp(-t * 45) * 0.5
    m = sub + thump + crack
    m /= np.max(np.abs(m)) + 1e-9
    return stereo(m)


def sizzle(dur, density=900, seed=None):
    """Hot-griddle sizzle: high hiss + random fat crackles, slowly breathing."""
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    hiss = hp(rng.standard_normal((n, 2)), 3000, 2)
    hiss = lp(hiss, 11000, 1)
    breathe = 0.75 + 0.25 * np.sin(2 * np.pi * 0.7 * t + rng.uniform(0, 6)) * np.sin(2 * np.pi * 2.3 * t)
    hiss *= breathe[:, None] * 0.35
    crack = np.zeros((n, 2))
    k = int(density * dur)
    pos = rng.integers(0, max(1, n - 400), k)
    amp = rng.pareto(2.5, k) * 0.12
    tail = np.exp(-np.arange(300) / 35.0)
    burst = rng.standard_normal((300, 2)) * tail[:, None]
    for p, a in zip(pos, amp):
        crack[p:p + 300] += burst * min(a, 0.9)
    crack = hp(crack, 1500, 1)
    m = hiss + crack
    return m / (np.max(np.abs(m)) + 1e-9)


def chime():
    """Two-note bright chime for the call to action."""
    out = np.zeros((int(1.6 * SR), 2))
    for i, (f0, pan) in enumerate([(1318.5, -0.25), (1975.5, 0.25)]):
        n = int(1.3 * SR)
        t = np.arange(n) / SR
        m = sum(a * np.sin(2 * np.pi * f0 * r * t) * np.exp(-t * d)
                for r, a, d in [(1, 1.0, 3.2), (2.0, 0.35, 5), (3.01, 0.18, 7), (4.2, 0.08, 9)])
        m *= np.minimum(1, t / 0.004)
        s = int(i * 0.13 * SR)
        out[s:s + n] += stereo(m / 1.6, pan)
    return out


SAMPLE = {}


def sample(name):
    if name not in SAMPLE:
        SAMPLE[name] = load(os.path.join(HERE, "sfx", name))
    return SAMPLE[name]


# ---------------------------------------------------------------- sound plan
# per reel: which clips use their own (cleaned) source audio, at what level,
# plus extra synth events. Clip indices refer to build.REELS[name]["cuts"].
# src: {clip: gain_dB}   bed: {clip: gain_dB} synth sizzle under that clip
# whoosh: clip indices whose START gets a whoosh (lands right on the cut)
PLAN = {
    "smash": {
        "src": {1: -17, 2: -13, 3: -15, 4: -18, 5: -17, 6: -19, 7: -21, 8: -21, 9: -19, 10: -22},
        "bed": {0: -24, 4: -30, 5: -30, 11: -29, 12: -31},
        "whoosh": [1, 4, 7, 11],
        "impact": [(2, 0.0, -6)],          # (clip, offset s, dB): the smash
        "pop_labels": True,
    },
    "twister": {
        "src": {1: -19, 2: -18, 8: -21, 9: -15, 10: -15, 12: -16},
        "bed": {1: -30, 9: -27, 10: -27},
        "whoosh": [1, 3, 8, 9, 11, 13],
        "impact": [],
        "pop_labels": True,
    },
    "waffle": {
        "src": {4: -16},                   # butter on the hot iron = real sizzle
        "bed": {0: -27, 1: -32, 2: -34, 3: -27, 5: -25},   # hot iron / batter hitting it
        "whoosh": [1, 3, 4, 5],
        "impact": [],
        "pop_labels": True,
    },
}


def timeline(name):
    """Clip start/duration in the reel, exactly as build.py lays them out."""
    durs = []
    for c in build.REELS[name]["cuts"]:
        d_in = build.ts(c[2]) - build.ts(c[1])
        durs.append(max(1, round(d_in / c[3] * build.FPS)) / build.FPS)
    starts = [sum(durs[:k]) for k in range(len(durs))]
    return starts, durs, sum(durs)


def place(track, clip, at):
    s = int(round(at * SR))
    if s >= len(track):
        return
    e = min(len(track), s + len(clip))
    track[s:e] += clip[:e - s]


def atempo_chain(speed):
    parts = []
    while speed > 2.0:
        parts.append("atempo=2.0")
        speed /= 2.0
    while speed < 0.5:
        parts.append("atempo=0.5")
        speed /= 0.5
    parts.append(f"atempo={speed:.5f}")
    return ",".join(parts)


def build_sfx(name):
    cfg = build.REELS[name]
    plan = PLAN[name]
    starts, durs, total = timeline(name)
    n = int(np.ceil(total * SR)) + SR
    track = np.zeros((n, 2))

    # 1) cleaned source audio (sizzle, knife, paper)
    for i, gain in plan["src"].items():
        src, a, b, speed = cfg["cuts"][i][:4]
        a, b = build.ts(a), build.ts(b)
        af = f"highpass=f=900,highpass=f=900,lowpass=f=13000,{atempo_chain(speed)}"
        x = load(build.SRC[src], a, b - a, af)[: int(durs[i] * SR)]
        x = x / rms(x) * db(gain)
        place(track, edge_fade(x, 0.02, 0.06), starts[i])

    # 2) synthetic sizzle beds
    for i, gain in plan["bed"].items():
        x = sizzle(durs[i] + 0.1, seed=i) * db(gain) * 3.0
        place(track, edge_fade(x, 0.08, 0.12), starts[i])

    # 3) whooshes, centred so the peak lands on the cut
    for i in plan["whoosh"]:
        w = whoosh(0.42, up=(i % 2 == 0)) * db(-14)
        place(track, w, max(0, starts[i] - 0.29))

    # 4) impacts
    for i, off, g in plan["impact"]:
        place(track, impact() * db(g), starts[i] + off)

    # 5) pop on every label / title, chime on the CTA (same timing rule as build.py)
    for o in cfg["overlays"]:
        st = starts[o["cut"]] + (0.0 if o["cut"] == 0 else 0.12)
        if o["type"] == "cta":
            place(track, chime() * db(-11), st)
        elif plan["pop_labels"]:
            g = -9 if o["type"] == "title" else -13
            place(track, sample("pop.mp3") * db(g), st)

    track = track[: int(round(total * SR))]
    # glue: gentle bus compression + true-peak safe limiter, then loudness target
    stem = os.path.join(OUT, f"reel_{name}_sfx.wav")
    raw = os.path.join(build.WORK, name, "sfx_raw.f32")
    os.makedirs(os.path.dirname(raw), exist_ok=True)
    track.astype(np.float32).tofile(raw)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", raw,
                    "-af", "acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2,"
                           "loudnorm=I=-18:TP=-2:LRA=9,aresample=48000",
                    "-c:a", "pcm_s16le", stem], check=True)

    # mux into the reel (video copied untouched)
    reel = os.path.join(OUT, f"reel_{name}.mp4")
    tmp = reel + ".tmp.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", reel, "-i", stem, "-map", "0:v", "-map", "1:a",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", tmp],
                   check=True)
    os.replace(tmp, reel)
    print(f"{name}: sfx {total:.2f}s -> {reel}")


if __name__ == "__main__":
    for nm in sys.argv[1:] or list(PLAN):
        build_sfx(nm)
