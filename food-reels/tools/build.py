#!/usr/bin/env python3
"""Builds the three product reels (smash, twister, waffle) from the raw phone clips.

Each reel = list of (source, start, end, speed) cuts -> stabilised, graded,
9:16 1080x1920 clips with a gentle push-in -> concatenated -> Arabic text
overlays -> silent AAC track (music/voice gets added later).

Usage: python3 tools/build.py [smash|twister|waffle ...]
"""
import json, os, subprocess, sys, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
UP = "/root/.claude/uploads/dd14a80a-83a7-5b4b-a457-35c30182a552"
SRC = {
    "smash": f"{UP}/0cf8846d-IMG_9665______________________________________________________.mp4",   # IMG_9665
    "twister": f"{UP}/19cf9c32-IMG_9667______.mp4",                                                 # IMG_9667
    "waffle": f"{UP}/f656c69c-IMG_9668______.mp4",                                                  # IMG_9668 (2nd half = twister wrap)
}
WORK = os.environ.get("REEL_WORK", "/tmp/claude-0/s/677389007431/scratchpad/work")
OUT = os.path.join(ROOT, "out")
FPS = 30


def ts(s):
    """'m:ss.xx' or seconds -> float seconds."""
    if isinstance(s, (int, float)):
        return float(s)
    m, sec = s.split(":")
    return int(m) * 60 + float(sec)


# ---------------------------------------------------------------- edit lists
# (source, start, end, speed, label-id or None)
REELS = {
    "smash": {
        "cuts": [
            ("smash", "6:28.10", "6:30.00", 1.0),   # HOOK: open the burger, cheesy patties
            ("smash", "0:17.50", "0:20.00", 1.5),   # balls go on the griddle
            ("smash", "1:10.25", "1:13.75", 1.25),  # the one clean SMASH + reveal (frozen struggle cut)
            ("smash", "2:32.25", "2:35.00", 1.25),  # crust forming
            ("smash", "3:41.50", "3:44.00", 1.25),  # sizzling, browned
            ("smash", "4:41.75", "4:43.75", 1.0),   # cheese slice on
            ("smash", "4:51.00", "4:54.00", 1.5),   # cheese melting on both
            ("smash", "4:58.25", "5:01.00", 1.25),  # stack the patties
            ("smash", "5:19.00", "5:20.50", 1.0),   # sauce on toasted bun
            ("smash", "5:26.00", "5:27.75", 1.0),   # lettuce
            ("smash", "5:30.00", "5:33.50", 1.25),  # cheesy stack on the spatula
            ("smash", "5:49.50", "5:54.00", 1.75),  # ketchup swirl on top bun
            ("smash", "6:24.50", "6:30.00", 1.25),  # pick it up, open it
            ("smash", "6:30.00", "6:36.00", 1.4),   # cheese pull close-up
        ],
        "denoise": True,
        "overlays": [
            {"id": "title", "type": "title", "kicker": "دبل تشيز", "text": "سماش برجر", "sub": "على الصاج 🔥", "top": 300, "cut": 0, "dur": "cut"},
            {"id": "l_smash", "type": "label", "text": "سماش 💥", "top": 1240, "cut": 2},
            {"id": "l_cheese", "type": "label", "text": "شيدر سايح 🧀", "top": 1240, "cut": 6},
            {"id": "l_bun", "type": "label", "text": "عيش محمّص وصوص", "top": 1240, "cut": 8},
            {"id": "cta", "type": "cta", "text": "اطلبه دلوقتي", "sub": "🍔 سماش برجر", "top": 300, "cut": 13},
        ],
    },
    "twister": {
        "cuts": [
            ("twister", "1:03.00", "1:04.60", 1.0, (1.3, 0.5, 0.7)),   # HOOK: loaded filling, crispy chicken + cheddar
            ("twister", "0:00.50", "0:04.50", 2.0),  # tortilla on the griddle, flip
            ("twister", "0:12.50", "0:15.50", 2.0),  # slicing the cheddar
            ("twister", "0:17.60", "0:19.40", 1.25, (1.35, 0.5, 0.68)),  # cheese onto the tortilla
            ("twister", "0:29.00", "0:35.50", 2.5, (1.35, 0.45, 0.7)),   # sauce
            ("twister", "0:38.00", "0:45.00", 3.0, (1.35, 0.6, 0.7)),    # lettuce
            ("twister", "0:55.80", "0:57.40", 1.0, (1.3, 0.55, 0.7)),    # crispy chicken goes on
            ("twister", "1:00.80", "1:03.00", 1.25, (1.3, 0.5, 0.7)),    # sauce over the chicken
            ("twister", "1:07.00", "1:15.50", 2.5, (1.15, 0.5, 0.62)),   # roll it up
            ("twister", "1:18.50", "1:22.50", 2.0),  # onto the griddle
            ("twister", "1:24.00", "1:28.00", 2.0),  # press and toast
            ("waffle", "0:57.00", "0:59.50", 1.0),   # toasted twister on the paper
            ("waffle", "1:13.50", "1:22.00", 3.0),   # wrap it
            ("waffle", "1:09.00", "1:10.60", 1.0),   # into the bag
        ],
        "denoise": False,
        "overlays": [
            {"id": "title", "type": "title", "kicker": "كرسبي", "text": "تويستر", "sub": "متحمّر على الصاج 🔥", "top": 300, "cut": 0, "dur": "cut"},
            {"id": "l_cheese", "type": "label", "text": "شيدر 🧀", "top": 330, "cut": 3},
            {"id": "l_sauce", "type": "label", "text": "صوص وخس", "top": 330, "cut": 4, "to_cut": 5},
            {"id": "l_chicken", "type": "label", "text": "فراخ كرسبي 🍗", "top": 330, "cut": 6, "to_cut": 7},
            {"id": "l_roll", "type": "label", "text": "يتلف ويتحمّر", "top": 330, "cut": 8, "to_cut": 9},
            {"id": "cta", "type": "cta", "text": "اطلبه دلوقتي", "sub": "🌯 تويستر", "top": 300, "cut": 13},
        ],
    },
    "waffle": {
        "cuts": [
            ("waffle", "0:09.40", "0:12.60", 1.0),   # HOOK: batter ribbon falling
            ("waffle", "0:00.00", "0:00.90", 1.0),   # empty hot iron
            ("waffle", "0:01.00", "0:05.00", 2.0),   # stir + ladle the batter
            ("waffle", "0:21.50", "0:25.50", 1.5),   # pour
            ("waffle", "0:41.00", "0:44.50", 1.5),   # butter on the plate
            ("waffle", "0:26.00", "0:28.40", 1.0),   # iron filled to the edge (end card)
        ],
        "denoise": False,
        "overlays": [
            {"id": "title", "type": "title", "kicker": "طازة", "text": "وافل", "sub": "خطوة بخطوة ✨", "top": 300, "cut": 0, "dur": "cut"},
            {"id": "l_batter", "type": "label", "text": "العجينة", "top": 1240, "cut": 2},
            {"id": "l_iron", "type": "label", "text": "على مكنة الوافل", "top": 1240, "cut": 3},
            {"id": "l_butter", "type": "label", "text": "زبدة 🧈", "top": 1240, "cut": 4},
            {"id": "cta", "type": "cta", "text": "اطلبه دلوقتي", "sub": "🧇 وافل", "top": 300, "cut": 5},
        ],
    },
}


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(" ".join(cmd))
        print(r.stderr[-3000:])
        raise SystemExit(1)
    return r


def build_clip(name, i, cut, denoise):
    src, a, b, speed = cut[:4]
    # optional reframe: (zoom, cx, cy) -> punch in on the action (cx, cy as 0..1 of frame)
    fz, cx, cy = cut[4] if len(cut) > 4 else (1.0, 0.5, 0.5)
    a, b = ts(a), ts(b)
    d_in = b - a
    d_out = d_in / speed
    nframes = max(1, round(d_out * FPS))
    base = os.path.join(WORK, name, f"c{i:02d}")
    trf = base + ".trf"
    out = base + ".mp4"
    # pass 1: motion analysis
    run(["ffmpeg", "-v", "error", "-y", "-ss", f"{a:.3f}", "-t", f"{d_in:.3f}", "-i", SRC[src], "-an",
         "-vf", f"vidstabdetect=shakiness=6:accuracy=12:result={trf}", "-f", "null", "-"])
    zoom_in = (i % 2 == 0)
    z = f"{fz}*(1.0+0.07*on/{nframes})" if zoom_in else f"{fz}*(1.07-0.07*on/{nframes})"
    pre = "hqdn3d=1.5:1.5:5:5," if denoise else ""
    sharp = "unsharp=5:5:0.9:5:5:0.0" if denoise else "unsharp=5:5:0.45:5:5:0.0"
    vf = (
        f"vidstabtransform=input={trf}:smoothing=14:optzoom=1:zoomspeed=0.25:interpol=bicubic,"
        f"setpts=(PTS-STARTPTS)/{speed},fps={FPS},{pre}"
        # cover-scale to 2x of 1080x1920 so the push-in has sub-pixel precision
        f"scale=2160:3840:force_original_aspect_ratio=increase:flags=lanczos,crop=2160:3840,"
        f"zoompan=z='{z}':x='max(0,min(iw-iw/zoom,iw*{cx}-iw/zoom/2))':y='max(0,min(ih-ih/zoom,ih*{cy}-ih/zoom/2))':d=1:s=1080x1920:fps={FPS},"
        # grade: a bit warmer, punchier, food-friendly saturation
        f"eq=contrast=1.08:saturation=1.25:gamma=0.97,"
        f"colorbalance=rm=0.04:gm=0.0:bm=-0.04:rh=0.02:bh=-0.03,"
        f"{sharp},vignette=angle=PI/6,format=yuv420p"
    )
    run(["ffmpeg", "-v", "error", "-y", "-ss", f"{a:.3f}", "-t", f"{d_in:.3f}", "-i", SRC[src], "-an",
         "-vf", vf, "-frames:v", str(nframes), "-c:v", "libx264", "-preset", "medium", "-crf", "15",
         "-r", str(FPS), out])
    return out, nframes / FPS


def build_reel(name):
    cfg = REELS[name]
    os.makedirs(os.path.join(WORK, name), exist_ok=True)
    clips, durs = [], []
    for i, cut in enumerate(cfg["cuts"]):
        p, d = build_clip(name, i, cut, cfg["denoise"])
        clips.append(p)
        durs.append(d)
        print(f"  {name} clip {i:02d}: {d:.2f}s")
    starts = [sum(durs[:k]) for k in range(len(durs))]
    total = sum(durs)

    # concat (same codec params -> stream copy)
    lst = os.path.join(WORK, name, "list.txt")
    with open(lst, "w") as f:
        for p in clips:
            f.write(f"file '{p}'\n")
    joined = os.path.join(WORK, name, "joined.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", joined])

    # overlays
    ovdir = os.path.join(WORK, name, "ov")
    spec = os.path.join(WORK, name, "ov.json")
    with open(spec, "w") as f:
        json.dump(cfg["overlays"], f, ensure_ascii=False)
    run(["node", os.path.join(HERE, "render_overlays.js"), spec, ovdir])

    inputs = ["-i", joined]
    fc = []
    last = "0:v"
    for k, o in enumerate(cfg["overlays"]):
        c0 = o["cut"]
        c1 = o.get("to_cut", c0)
        st = starts[c0] + (0.0 if c0 == 0 else 0.12)
        en = starts[c1] + durs[c1] if c1 + 1 <= len(durs) else total
        if o["type"] == "cta":
            en = total
        en = min(en, total) - (0.0 if o["type"] == "cta" else 0.08)
        dur = en - st
        inputs += ["-loop", "1", "-t", f"{total:.3f}", "-i", os.path.join(ovdir, o["id"] + ".png")]
        idx = k + 1
        fo = min(0.18, dur / 4)
        fade = f"fade=t=in:st={st:.3f}:d=0.18:alpha=1"
        if o["type"] != "cta":
            fade += f",fade=t=out:st={en - fo:.3f}:d={fo:.3f}:alpha=1"
        fc.append(f"[{idx}:v]format=rgba,{fade}[o{k}]")
        # slide up 40px while fading in
        y = f"if(lt(t,{st:.3f}+0.25),40*(1-(t-{st:.3f})/0.25),0)"
        fc.append(f"[{last}][o{k}]overlay=x=0:y='{y}':enable='between(t,{st:.3f},{en:.3f})'[v{k}]")
        last = f"v{k}"
    os.makedirs(OUT, exist_ok=True)
    out = os.path.join(OUT, f"reel_{name}.mp4")
    run(["ffmpeg", "-v", "error", "-y", *inputs,
         "-f", "lavfi", "-t", f"{total:.3f}", "-i", "anullsrc=r=48000:cl=stereo",
         "-filter_complex", ";".join(fc), "-map", f"[{last}]", "-map", f"{len(cfg['overlays']) + 1}:a",
         "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-profile:v", "high", "-pix_fmt", "yuv420p",
         "-r", str(FPS), "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", out])
    # cut sheet for the record
    edl = os.path.join(OUT, f"reel_{name}_cuts.txt")
    with open(edl, "w") as f:
        for i, (cut, s0, d) in enumerate(zip(cfg["cuts"], starts, durs)):
            f.write(f"{i:02d}  reel {s0:6.2f}-{s0 + d:6.2f}s  <- {cut[0]:8s} {cut[1]}-{cut[2]}  x{cut[3]}\n")
        f.write(f"total {total:.2f}s\n")
    print(f"{name}: {total:.2f}s -> {out}")


if __name__ == "__main__":
    names = sys.argv[1:] or list(REELS)
    for n in names:
        build_reel(n)
