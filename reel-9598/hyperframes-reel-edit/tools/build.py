"""Generate the HyperFrames project files from timing-map.json + scene templates.

- index.html                    root: A-roll source ranges, crop states, scene hosts, captions host, SFX
- compositions/captions.html    word-timed caption groups for every presenter window
- compositions/gN-*.html        scenes from tools/scenes/gN-*.html; {{wN}} / {{wNe}} become the
                                scene-local start / end of transcript word N, {{D}} the slot length

Scene boundaries, crop punches and caption groups are written against word ids, so a new
timing map (e.g. a different silence trim) regenerates a consistent project.
Usage: python3 -I tools/build.py
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FPS = 24
tm = json.load(open(ROOT / "timing-map.json"))
W = {int(w["id"][1:]): w for w in tm["words_output"]}
SPEECH_END = tm["output_duration_speech"]

def f(t):
    return round(round(t * FPS) / FPS, 4)

def ws(n, d=0.0):
    return f(W[n]["start"] + d)

def we(n, d=0.0):
    return f(W[n]["end"] + d)

HOLD = 12 / FPS                        # "مش مبسوط" card holds 12 frames after the last word
CTA_END = f(SPEECH_END + HOLD)
END_CARD = 90 / FPS                    # Spin Kora like & subscribe end card (3.75 s, no speech)
TOTAL = f(CTA_END + END_CARD)

# ---------------------------------------------------------------- scenes (output seconds)
SCENES = [
    # id, template, start, end, label
    ("g1", "g1-ticket.html", ws(4, -0.02), ws(9, -0.06), "Hook: today's Ahly match"),
    ("g2", "g2-balance.html", ws(17, -0.04), ws(26, -0.04), "Not bad, not good"),
    ("g3", "g3-ruler.html", ws(34, -0.04), ws(41, -0.10), "Not your measure"),
    ("g4", "g4-tiers.html", ws(46, -0.04), ws(56, -0.04), "Confederation = second tier"),
    ("g5", "g5-measure.html", ws(80, -0.04), ws(86, -0.06), "Measured by league or champions"),
    ("g6", "g6-bracket.html", ws(92, -0.04), ws(98, -0.04), "Ahly in the Confederation"),
    ("g7", "g7-cta.html", ws(104, -0.02), CTA_END, "CTA: not happy"),
    ("g8", "g8-subscribe.html", CTA_END, TOTAL, "End card: like & subscribe, Spin Kora"),
]

# ---------------------------------------------------------------- crop states (A-roll)
# (output time, scale) — scale of the camera wrapper; origin sits near the chin so a punch
# pushes the empty car ceiling out of frame and keeps eyes and mouth clear of the captions.
def a_starts():
    return [e for _, _, _, e, _ in SCENES[:-2]]
AS = a_starts()
CROP = [
    (AS[0], 1.08),          # A1 "الواحد كان بيتفرج…"
    (AS[1], 1.00),          # A2 "بس الأهلي…"
    (ws(28, -0.04), 1.15),  #    punch "مش دي البطولة بتاعتك يا أهلي"
    (AS[2], 1.08),          # A3 "يعني كان أنا قاعد أتفرج"
    (AS[3], 1.00),          # A4 "يا ريت بنقول درجة تانية"
    (ws(64, -0.04), 1.15),  #    punch "مكانة الأهلي دي"
    (ws(67, -0.04), 1.08),  #    "الأهلي لازم سريعًا يرجع…"
    (AS[4], 1.00),          # A5 "لكن هو مبروك"
    (ws(89, -0.04), 1.08),  #    "والواحد يحاول يتقبل"
    (AS[5], 1.00),          # A6 "لكن ما عنديش حاجة أقولها"
    (ws(102, -0.04), 1.15), #    punch "غير إني" before the CTA card
]
FACE_ORIGIN = "50% 64%"
PUSH_TO = 1.12
# vertical lift per crop state (px): uses the empty ceiling so the face rises away from the caption
# band; each stays below the bottom overflow of that scale (0.36 x (s - 1) x 1920)
LIFT = {1.0: 0, 1.08: -52, 1.12: -78, 1.15: -100}

# ---------------------------------------------------------------- caption highlights
HL = {14: "o", 33: "o", 60: "o", 64: "o", 72: "o", 88: "t", 91: "o", 103: "o"}
CAPTION_GROUPS = [
    [2, 3, 4],
    [9, 10, 11], [12, 13, 14], [15, 16],
    [26, 27], [28, 29, 30], [31, 32, 33],
    [41, 42, 43], [44, 45],
    [56, 57, 58], [59, 60], [61, 62, 63], [64, 65, 66], [67, 68], [69, 70], [71, 72],
    [86, 87, 88], [89, 90, 91],
    [98, 99], [100, 101], [102, 103],
]

# Sound design. Every entry is aligned on the file's measured transient peak so the hit lands
# on the visual beat: start = hit - peak. hit = ("w", word, offset) | ("s", scene, offset) | ("t", sec)
SFX_FILES = {  # file: (peak s, default play length s)
    "whoosh-short": (0.165, 0.40), "impact-bass-1": (0.076, 1.20), "pop": (0.122, 0.30),
    "click": (0.075, 0.22), "ping": (0.328, 0.80), "sparkle": (0.030, 1.10),
    "error": (0.741, 0.95), "typing": (0.450, 1.00), "notification": (0.233, 1.15),
}
SFX = [  # id, file, hit, volume
    ("sfx-open", "impact-bass-1", ("t", 0.076), 0.16),
    *[(f"sfx-in-{g}", "whoosh-short", ("s", g, 0.0), 0.42) for g in ("g1", "g2", "g3", "g4", "g5", "g6", "g7")],
    ("sfx-in-g8", "whoosh-short", ("s", "g8", 0.0), 0.75),
    ("sfx-stamp", "pop", ("w", 7, 0.20), 0.55),                 # G1 stamp lands on "النهارده"
    ("sfx-tilt", "click", ("w", 20, 0.08), 0.60),               # G2 beam tips on "وحش"
    ("sfx-level", "click", ("w", 23, 0.16), 0.50),              #    and levels on "حلو"
    ("sfx-punch1", "impact-bass-1", ("w", 28, -0.04), 0.14),    # A2 punch-in
    ("sfx-mark", "whoosh-short", ("w", 38, 0.18), 0.22),        # G3 marker slides
    ("sfx-level3", "pop", ("w", 40, 0.10), 0.45),               #    "مستواك"
    ("sfx-slam", "impact-bass-1", ("w", 54, 0.34), 0.30),       # G4 card slams onto step 2
    ("sfx-buzz", "error", ("w", 55, 0.25), 0.80),               #    "درجة تانية" buzzer
    ("sfx-punch2", "impact-bass-1", ("w", 64, -0.04), 0.14),    # A4 punch-in
    ("sfx-cup1", "ping", ("w", 83, 0.0), 0.35),                 # G5 league cup
    ("sfx-cup2", "sparkle", ("w", 85, 0.0), 0.18),              #    champions cup
    ("sfx-row", "whoosh-short", ("w", 95, 0.06), 0.30),         # G6 Ahly row slides in
    ("sfx-conf", "impact-bass-1", ("w", 97, 0.05), 0.22),       #    "الكونفدرالية"
    ("sfx-punch3", "impact-bass-1", ("w", 102, -0.04), 0.14),   # A6 punch-in
    ("sfx-mabsout", "pop", ("w", 105, 0.10), 0.50),             # G7 "مبسوط"
    ("sfx-type", "typing", ("w", 105, 0.24), 0.25),             #    "اكتب رأيك"
    ("sfx-like", "pop", ("s", "g8", 0.77), 0.95),               # G8 like tap
    ("sfx-sub", "click", ("s", "g8", 1.10), 0.70),              #    subscribe tap
    ("sfx-bell", "notification", ("s", "g8", 1.27), 0.40),      #    bell rings
    ("sfx-brand", "impact-bass-1", ("s", "g8", 1.50), 0.28),    #    Spin Kora mark lands
    ("sfx-shine", "sparkle", ("s", "g8", 1.66), 0.14),
]

AR = ("U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,"
      "U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC")
LA = ("U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,"
      "U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD")
FONT_CSS = ("@font-face{font-family:'Bebas Neue';font-style:normal;font-weight:400;font-display:block;"
            "src:url('assets/fonts/bebas-neue-latin-400-normal.woff2') format('woff2');}\n")
for wt in (400, 600, 700, 800, 900):
    FONT_CSS += (f"@font-face{{font-family:'Cairo';font-style:normal;font-weight:{wt};font-display:block;"
                 f"src:url('assets/fonts/cairo-arabic-{wt}-normal.woff2') format('woff2');unicode-range:{AR};}}\n")
    FONT_CSS += (f"@font-face{{font-family:'Cairo';font-style:normal;font-weight:{wt};font-display:block;"
                 f"src:url('assets/fonts/cairo-latin-{wt}-normal.woff2') format('woff2');unicode-range:{LA};}}\n")

PALETTE = """
  --paper:#E9E0D3; --paper-dark:#D4C8B8; --paper-light:#F6F0E7; --cream:#FFFDF7;
  --ink:#1B1D1E; --ink-soft:#3A3D3E; --accent-warm:#E66A21; --accent-warm-dark:#C85218;
  --accent-cool:#2A8791; --accent-cool-dark:#216A72; --accent-gold:#D8A44A;
"""

SCENE_BASE_CSS = """
#root { position:absolute; inset:0; overflow:hidden; direction:rtl; %s
  background: radial-gradient(120%% 85%% at 50%% 30%%, #F6F0E7 0%%, #E9E0D3 56%%, #DACDBB 100%%);
  font-family:'Cairo', sans-serif; color:var(--ink); }
#root .sheet { position:absolute; inset:46px; border:2px solid rgba(27,29,30,.09); border-radius:4px; }
#root .kicker { position:absolute; left:80px; right:80px; text-align:center; font-weight:700;
  font-size:52px; line-height:1.3; color:var(--ink-soft); }
#root .hero { position:absolute; left:70px; right:70px; text-align:center; font-weight:900;
  line-height:1.12; color:var(--ink); }
#root .mask { display:inline-block; overflow:hidden; padding:0.2em 0.06em 0.36em; margin:-0.1em -0.06em -0.2em; vertical-align:top; }
#root .mask > .in { display:block; }
#root .w { display:inline-block; }
#root .warm { color:var(--accent-warm-dark); }
#root .cool { color:var(--accent-cool-dark); }
#root svg { position:absolute; overflow:visible; }
""" % ("".join(PALETTE.split("\n")))

def render_scene(sid, tpl, start, end):
    src = (ROOT / "tools/scenes" / tpl).read_text(encoding="utf-8")
    dur = round(end - start, 4)

    def rep(m):
        n, e = int(m.group(1)), m.group(2)
        w = W[n]
        t = (w["end"] if e else w["start"]) - start
        return f"{min(dur - 0.05, max(0.0, round(t, 3)))}"
    src = re.sub(r"\{\{w(\d+)(e?)\}\}", rep, src)
    src = src.replace("{{D}}", f"{dur}").replace("{{ID}}", sid)
    m = re.search(r"<!--STYLE-->(.*?)<!--/STYLE-->", src, re.S)
    style = m.group(1) if m else ""
    body = re.sub(r"<!--STYLE-->.*?<!--/STYLE-->", "", src, flags=re.S)
    sm = re.search(r"<script>.*?</script>", body, re.S)
    script = sm.group(0) if sm else ""
    body = body.replace(script, "")
    html = f"""<template>
  <style>
{FONT_CSS}{SCENE_BASE_CSS}{style}
  </style>
  <div id="root" data-composition-id="{sid}" data-width="1080" data-height="1920" data-duration="{dur}" lang="ar" dir="rtl">
    <div class="sheet" aria-hidden="true"></div>
{body.strip()}
  </div>
  {script.strip()}
</template>
"""
    (ROOT / "compositions" / tpl).write_text(html, encoding="utf-8")
    return dur

def a_windows():
    wins, t = [], 0.0
    for sid, tpl, s, e, _ in SCENES:
        if s > t:
            wins.append((t, s))
        t = e
    return [(a, min(b, SPEECH_END)) for a, b in wins if a < SPEECH_END]

def caption_groups():
    wins = a_windows()
    groups = []
    for ids in CAPTION_GROUPS:
        wl = [W[n] for n in ids]
        win = next(w for w in wins if w[0] - 0.08 <= wl[0]["start"] < w[1])
        groups.append({"words": wl, "win": win})
    for g in groups:
        g["start"] = f(max(g["win"][0] + (0.12 if g["win"][0] == 0 else 0), g["words"][0]["start"] - 0.04))
    for i, g in enumerate(groups):
        a, b = g["win"]
        nxt = groups[i + 1] if i + 1 < len(groups) else None
        end = min(g["words"][-1]["end"] + 0.30, b)
        if nxt and nxt["win"] == g["win"]:
            end = nxt["start"] if nxt["start"] - g["words"][-1]["end"] < 0.35 else min(end, nxt["start"])
        g["end"] = f(end)
    return groups

def render_captions():
    groups = caption_groups()
    items, script = [], []
    for i, g in enumerate(groups, 1):
        gid = f"c{i:02d}"
        chars = sum(len(w["text"]) for w in g["words"]) + len(g["words"]) - 1
        size = max(62, min(88, int(860 / max(1, chars * 0.52))))
        spans = []
        for w in g["words"]:
            n = int(w["id"][1:])
            cls = "cw" + (" hl-o" if HL.get(n) == "o" else " hl-t" if HL.get(n) == "t" else "")
            spans.append(f'<span id="{gid}-w{n}" class="{cls}">{w["text"]}</span>')
        dur = round(g["end"] - g["start"], 4)
        items.append(f'    <div id="{gid}" class="cg clip" data-start="{g["start"]}" data-duration="{dur}" '
                     f'data-track-index="0" style="font-size:{size}px"><div id="{gid}-in" class="ci">'
                     + " ".join(spans) + "</div></div>")
        script.append(f'  tl.fromTo("#{gid}-in", {{opacity:0, y:14}}, {{opacity:1, y:0, duration:0.125, ease:"power2.out"}}, {g["start"]});')
        for w in g["words"]:
            n = int(w["id"][1:])
            t = max(g["start"], round(w["start"], 3))
            col = {"o": "#FF8A3D", "t": "#62C6CF"}.get(HL.get(n), None)
            to = '{opacity:1, duration:0.083, ease:"none"' + (f', color:"{col}"' if col else "") + "}"
            frm = '{opacity:0.5' + (', color:"#FFFDF8"' if col else "") + "}"
            script.append(f'  tl.fromTo("#{gid}-w{n}", {frm}, {to}, {t});')
    html = f"""<template>
  <style>
{FONT_CSS}
#root {{ position:absolute; inset:0; pointer-events:none; }}
#root .cg {{ position:absolute; left:0; right:0; top:1292px; text-align:center; direction:rtl;
  font-family:'Cairo', sans-serif; font-weight:800; line-height:1.18; color:#FFFDF8; overflow:visible; }}
#root .ci {{ position:relative; isolation:isolate; display:inline-block; max-width:900px; padding:0 34px; }}
#root .ci::before {{ content:""; position:absolute; left:-70px; right:-70px; top:-34px; bottom:-30px; z-index:0;
  background: radial-gradient(closest-side, rgba(14,10,10,.70) 0%, rgba(14,10,10,.58) 52%, rgba(14,10,10,.26) 80%, rgba(14,10,10,0) 100%); }}
#root .cw {{ display:inline-block; opacity:.55; position:relative; z-index:1;
  text-shadow: 0 2px 3px rgba(12,8,8,.5), 0 0 14px rgba(12,8,8,.35); }}
  </style>
  <div id="root" data-composition-id="captions" data-width="1080" data-height="1920" lang="ar" dir="rtl">
{chr(10).join(items)}
  </div>
  <script>
  const tl = gsap.timeline({{ paused: true }});
{chr(10).join(script)}
  window.__timelines["captions"] = tl;
  </script>
</template>
"""
    (ROOT / "compositions/captions.html").write_text(html, encoding="utf-8")
    return groups

def render_root(sfx_times):
    vids = []
    for s in tm["segments"]:
        vids.append(
            f'        <video id="{s["id"]}" class="clip aroll" src="assets/media/aroll.mp4" '
            f'data-start="{s["out_start"]}" data-duration="{s["duration"]}" data-media-start="{s["src_start"]}" '
            f'data-has-audio="true" data-volume="1" data-track-index="0" playsinline preload="auto"></video>')
    hosts = []
    for sid, tpl, s, e, label in SCENES:
        hosts.append(
            f'      <div id="{sid}" class="scene-host" data-composition-id="{sid}" data-composition-src="compositions/{tpl}" '
            f'data-start="{s}" data-duration="{round(e - s, 4)}" data-track-index="2" data-track-kind="graphics" '
            f'data-width="1080" data-height="1920" title="{label}"></div>')
    sfx = []
    lanes = []  # layered hits overlap on purpose: pack them onto separate audio lanes (tracks 4+)
    for (sid, name, _, vol), t in sorted(zip(SFX, sfx_times), key=lambda x: x[1]):
        dur = f(min(SFX_FILES[name][1], TOTAL - t))
        lane = next((i for i, end in enumerate(lanes) if end <= t), None)
        if lane is None:
            lanes.append(0.0); lane = len(lanes) - 1
        lanes[lane] = t + dur
        sfx.append(f'      <audio id="{sid}" class="clip" src="assets/sfx/{name}.mp3" data-start="{t}" '
                   f'data-duration="{dur}" data-volume="{vol}" data-track-index="{4 + lane}"></audio>')
    cam = [f'  tl.set(cam, {{ transformOrigin: "{FACE_ORIGIN}", scale: 1, y: 0 }}, 0);',
           f'  tl.fromTo(cam, {{ scale: 1, y: 0 }}, {{ scale: {PUSH_TO}, y: {LIFT[PUSH_TO]}, duration: 0.7, ease: "expo.out" }}, 0);']
    for t, sc in CROP:
        cam.append(f'  tl.set(cam, {{ scale: {sc}, y: {LIFT[sc]} }}, {t});')
    html = f"""<!doctype html>
<html lang="ar" dir="rtl" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <title>Ahly — not happy (reel)</title>
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
{FONT_CSS}
      :root {{{PALETTE}}}
      * {{ margin:0; padding:0; box-sizing:border-box; }}
      html, body {{ width:1080px; height:1920px; overflow:hidden; background:#1B1D1E; }}
      #root {{ position:relative; width:1080px; height:1920px; overflow:hidden; background:#1B1D1E; }}
      #aroll-cam {{ position:absolute; left:0; top:0; width:1080px; height:1920px; z-index:1; }}
      #aroll-cam video {{ position:absolute; left:0; top:0; width:1080px; height:1920px; object-fit:cover; }}
      .scene-host {{ z-index:10; }}
      #captions {{ z-index:5; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL}" data-fps="{FPS}"
         data-width="1080" data-height="1920">
      <!-- World A: presenter. Untimed camera wrapper (crop states) around the timed source ranges. -->
      <div id="aroll-cam">
{chr(10).join(vids)}
      </div>
      <!-- Word-timed captions (presenter windows only) -->
      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html"
           data-start="0" data-duration="{SCENES[-1][2]}" data-track-index="3" data-track-kind="captions"
           data-width="1080" data-height="1920"></div>
      <!-- World B: full-screen editorial interludes -->
{chr(10).join(hosts)}
      <!-- SFX (bundled HyperFrames/media-use set), well under the dialogue -->
{chr(10).join(sfx)}
    </div>
    <script>
  const tl = gsap.timeline({{ paused: true }});
  const cam = document.getElementById("aroll-cam");
{chr(10).join(cam)}
  window.__timelines["main"] = tl;
    </script>
  </body>
</html>
"""
    (ROOT / "index.html").write_text(html, encoding="utf-8")

if __name__ == "__main__":
    (ROOT / "compositions").mkdir(exist_ok=True)
    for sid, tpl, s, e, _ in SCENES:
        if (ROOT / "tools/scenes" / tpl).exists():
            render_scene(sid, tpl, s, e)
    S = {sid: s for sid, _, s, _, _ in SCENES}
    sfx_times = []
    for _, name, ref, _ in SFX:
        hit = (W[ref[1]]["start"] + ref[2]) if ref[0] == "w" else (S[ref[1]] + ref[2]) if ref[0] == "s" else ref[1]
        sfx_times.append(max(0.0, f(hit - SFX_FILES[name][0])))
    render_root(sfx_times)
    groups = render_captions()
    a_total = sum(b - a for a, b in a_windows())
    g_total = sum(e - s for _, _, s, e, _ in SCENES)
    print(f"total {TOTAL}s  A-roll {a_total:.3f}s ({a_total/TOTAL*100:.1f}%)  graphics {g_total:.3f}s ({g_total/TOTAL*100:.1f}%)")
    for sid, tpl, s, e, label in SCENES:
        print(f"  {sid} {s:7.3f}-{e:7.3f} ({e-s:.2f}s) {label}")
    print("crop", CROP)
    print(f"caption groups {len(groups)}")
    for g in groups:
        print(f'  {g["start"]:7.3f}-{g["end"]:7.3f} ' + " ".join(w["text"] for w in g["words"]))
