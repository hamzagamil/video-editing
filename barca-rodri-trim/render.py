"""Vertical 1080x1920 edit: talking head + Barça–Atlético summary with Rodri highlights.

Inputs (args): face_graded.mp4 (stabilised + graded talking head, 30 fps),
               match summary mp4 (640x358, 25 fps), face_raw.json (Haar face track),
               output path (video only; audio is muxed afterwards).

Timeline (seconds of the edited talk):
  A 0.00–5.90   full face, slow push-in, match title
  B 5.90–9.30   split: Atlético corner, Barça defending (src 143.1–146.5)
  C 9.30–12.20  full face punch-in, HANSI FLICK chip
  D 12.20–16.20 split: freeze on 146.5, Barça positions ringed + lines
  E 16.20–17.55 full face, tight punch-in
  F 17.55–23.30 split: celebration → freeze on #16, spotlight, ring, RODRI
  G/H/I 23.30–36.10 split: tactics board (high line → Rodri zone → links)
  J 36.10–40.35 split: Rodri close-up freeze, pulses on each "رهيب"
  K 40.35–end   full face, ease out
"""
import json, os, subprocess, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

FACE, MATCH, TRACK, OUT = sys.argv[1:5]
W, H, FPS = 1080, 1920, 30
PANEL_Y, PANEL_H = 170, 604            # footage panel (640x358 scaled 1.6875)
FACE_Y = PANEL_Y + PANEL_H + 24        # face panel top in split layout
YEL = (198, 255, 0)                    # Spin Kora neon lime #C6FF00 (RGB; BGR is (0, 255, 198))
F_BOLD = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
F_XB = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
F_MED = "/usr/share/fonts/opentype/inter/Inter-Medium.otf"
F_AR = os.environ.get("CAIRO_BLACK", "cairo-ar-900.ttf")   # Cairo Black (Arabic), converted from the repo's woff2
from PIL import ImageFilter
_fonts = {}
def font(p, s):
    if (p, s) not in _fonts: _fonts[(p, s)] = ImageFont.truetype(p, s)
    return _fonts[(p, s)]

def ease(x): x = min(max(x, 0.0), 1.0); return x * x * (3 - 2 * x)
def eout(x): x = min(max(x, 0.0), 1.0); return 1 - (1 - x) ** 3
def ramp(t, a, b): return ease((t - a) / (b - a)) if b > a else float(t >= a)

# ---------- talking head ----------
cap = cv2.VideoCapture(FACE)
face_frames = []
while True:
    ok, f = cap.read()
    if not ok: break
    face_frames.append(f)
N = len(face_frames)
raw = json.load(open(TRACK))
fx = np.full(N, np.nan); fy = np.full(N, np.nan)
for i, r in enumerate(raw[:N]):
    if r and r[2] > 230 and 300 < r[1] < 900:
        fx[i], fy[i] = r[0], r[1]
idx = np.arange(N); ok = ~np.isnan(fx)
fx = np.interp(idx, idx[ok], fx[ok]); fy = np.interp(idx, idx[ok], fy[ok])
k = np.ones(31) / 31                                   # 1 s moving average, then EMA
fx = np.convolve(np.pad(fx, 15, mode="edge"), k, "valid")
fy = np.convolve(np.pad(fy, 15, mode="edge"), k, "valid")

def face_view(i, zoom, out_w, out_h, face_at=0.42):
    """Crop of talking-head frame i, scaled to cover out_w x out_h, zoomed, following the face."""
    src = face_frames[min(i, N - 1)]
    s = max(out_w / 720, out_h / 1280) * zoom
    cw, ch = out_w / s, out_h / s
    cx = np.clip(fx[min(i, N - 1)], cw / 2, 720 - cw / 2)
    cy = np.clip(fy[min(i, N - 1)] - (face_at - 0.5) * ch, ch / 2, 1280 - ch / 2)
    M = np.float32([[s, 0, out_w / 2 - s * cx], [0, s, out_h / 2 - s * cy]])
    return cv2.warpAffine(src, M, (out_w, out_h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)

# ---------- match footage ----------
def grab(t0, dur, fps=FPS):
    cmd = ["ffmpeg", "-loglevel", "error", "-ss", f"{t0:.3f}", "-t", f"{dur:.3f}", "-i", MATCH,
           "-vf", f"fps={fps},scale=1080:{PANEL_H}:flags=lanczos,unsharp=5:5:0.5",
           "-f", "rawvideo", "-pix_fmt", "bgr24", "-"]
    b = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(b, np.uint8).reshape(-1, PANEL_H, 1080, 3)

SX, SY = 1080 / 640, PANEL_H / 358                     # src px → panel px
corner = grab(143.1, 3.45)                             # B
corner_freeze = grab(146.5, 0.05)[0]                   # D
cel = grab(62.55, 0.5)                                 # F lead-in (plays at 0.8x)
rodri_freeze = grab(63.0, 0.05)[0]                     # F / J

# Barça players (feet) on the 146.5 s frame, src coords; grouped in their lines
LINES = [[(174, 231), (212, 214), (234, 189), (257, 165)],   # on the goal line / six-yard box
         [(305, 191), (338, 177), (397, 192)],               # second line in the box
         [(360, 277), (532, 192), (518, 156)]]               # edge of the box / outlet
RODRI = (262, 95)                                            # #16 upper body on the 63.0 s frame

# ---------- drawing helpers ----------
def pil_overlay(img_bgr, draw_fn):
    im = Image.fromarray(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)).convert("RGBA")
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(ov), ov)
    return cv2.cvtColor(np.array(Image.alpha_composite(im, ov).convert("RGB")), cv2.COLOR_RGB2BGR)

def chip(d, x, y, text, size=40, fg=(20, 20, 20), bg=YEL, alpha=1.0, anchor="l"):
    f = font(F_XB, size)
    l, t, r, b = d.textbbox((0, 0), text, font=f)
    w, h = r - l, b - t
    if anchor == "c": x -= (w + 36) // 2
    a = int(255 * alpha)
    d.rounded_rectangle([x, y, x + w + 36, y + h + 26], radius=12, fill=bg + (a,))
    d.text((x + 18 - l, y + 13 - t), text, font=f, fill=fg + (a,))
    return w + 36

def text(d, x, y, s, size, fill=(255, 255, 255), alpha=1.0, f=F_BOLD, anchor="la", stroke=0):
    d.text((x, y), s, font=font(f, size), fill=fill + (int(255 * alpha),), anchor=anchor,
           stroke_width=stroke, stroke_fill=(0, 0, 0, int(200 * alpha)))

def spotlight(img, cx, cy, rx, ry, amount):
    if amount <= 0: return img
    m = np.zeros(img.shape[:2], np.float32)
    cv2.ellipse(m, (int(cx), int(cy)), (int(rx), int(ry)), 0, 0, 360, 1.0, -1)
    m = cv2.GaussianBlur(m, (0, 0), 25)
    dim = 1 - 0.68 * amount * (1 - m)
    return (img.astype(np.float32) * dim[..., None]).astype(np.uint8)

def ring(img, cx, cy, rx, ry, prog, color=(0, 255, 198), th=5):
    """Ellipse drawn on progressively (prog 0..1), with a soft glow. color is BGR."""
    if prog <= 0: return img
    glow = np.zeros_like(img)
    end = int(360 * eout(prog))
    cv2.ellipse(glow, (int(cx), int(cy)), (int(rx), int(ry)), 0, -90, -90 + end, color, th * 4, cv2.LINE_AA)
    glow = cv2.GaussianBlur(glow, (0, 0), 9)
    img = cv2.add(img, (glow * 0.8).astype(np.uint8))
    cv2.ellipse(img, (int(cx), int(cy)), (int(rx), int(ry)), 0, -90, -90 + end, color, th, cv2.LINE_AA)
    return img

def background(i):
    bg = face_view(i, 1.0, W // 4, H // 4)
    bg = cv2.GaussianBlur(bg, (0, 0), 6)
    bg = cv2.resize(bg, (W, H), interpolation=cv2.INTER_LINEAR)
    return (bg.astype(np.float32) * 0.28).astype(np.uint8)

def split_frame(i, t, panel, seg_t0, header=True):
    out = background(i)
    # footage panel with slight scale-in at segment start
    s = 0.94 + 0.06 * eout((t - seg_t0) / 0.25)
    pw, ph = int(1080 * s), int(PANEL_H * s)
    p = cv2.resize(panel, (pw, ph), interpolation=cv2.INTER_AREA)
    x0, y0 = (W - pw) // 2, PANEL_Y + (PANEL_H - ph) // 2
    out[y0:y0 + ph, x0:x0 + pw] = p
    # face panel
    fh = H - FACE_Y
    out[FACE_Y:, :] = face_view(i, zoom_split(t), W, fh, face_at=0.40)
    cv2.line(out, (0, FACE_Y - 12), (W, FACE_Y - 12), (0, 255, 198), 4, cv2.LINE_AA)
    return out

PULSES = [38.95, 39.43, 39.83]           # each "رهيب"
def zoom_split(t):
    z = 1.05
    for p in PULSES:
        z += 0.12 * max(0, 1 - abs(t - p - 0.06) / 0.16)
    return z

def header(d, t, t0):
    a = ramp(t, t0, t0 + 0.3)
    text(d, W // 2, 62, "BARÇA 2–1 ATLÉTICO", 58, alpha=a, anchor="mm")
    text(d, W // 2, 118, "LALIGA  •  2 DEC 2026", 30, fill=YEL, alpha=a, f=F_MED, anchor="mm")

# ---------- tactics board ----------
BW, BH = 1080, PANEL_H
PX0, PX1, PY0, PY1 = 40, 1040, 40, PANEL_H - 40
def bp(x, y): return (PX0 + x * (PX1 - PX0), PY0 + y * (PY1 - PY0))
def board_base():
    img = np.zeros((BH, BW, 3), np.uint8); img[:] = (38, 92, 30)
    for k in range(10):
        if k % 2: cv2.rectangle(img, (int(PX0 + k * 100), PY0), (int(PX0 + (k + 1) * 100), PY1), (42, 100, 34), -1)
    c = (225, 235, 225)
    cv2.rectangle(img, (PX0, PY0), (PX1, PY1), c, 3, cv2.LINE_AA)
    cv2.line(img, (540, PY0), (540, PY1), c, 3, cv2.LINE_AA)
    cv2.circle(img, (540, BH // 2), 80, c, 3, cv2.LINE_AA)
    for x0, sgn in ((PX0, 1), (PX1, -1)):
        cv2.rectangle(img, (x0, BH // 2 - 160), (x0 + sgn * 160, BH // 2 + 160), c, 3, cv2.LINE_AA)
        cv2.rectangle(img, (x0, BH // 2 - 70), (x0 + sgn * 55, BH // 2 + 70), c, 3, cv2.LINE_AA)
    return img
BOARD = board_base()
DEEP, HIGH = 0.20, 0.38
def board(t):
    img = BOARD.copy()
    hl = ramp(t, 25.3, 26.4)                                  # back line steps up on "دفاع متقدم"
    bx = DEEP + (HIGH - DEEP) * hl
    back = [bp(bx, y) for y in (0.14, 0.38, 0.62, 0.86)]
    gk = bp(0.05 + 0.07 * hl, 0.5)
    rod = bp(0.50 + 0.03 * hl, 0.50)
    mids = [bp(0.62, 0.30), bp(0.72, 0.14), bp(0.70, 0.62), bp(0.72, 0.88)]
    st = bp(0.86, 0.50)
    opp = [bp(0.465 + 0.0 * hl, 0.38), bp(0.455, 0.64)]
    # high-line marker
    if hl > 0:
        x = int(back[0][0])
        for y in range(PY0, PY1, 24):
            cv2.line(img, (x, y), (x, y + 12), (0, 255, 198), 3, cv2.LINE_AA)
        if hl > 0.3:
            ax = int(bp(DEEP, 0)[0])
            cv2.arrowedLine(img, (ax, BH // 2), (x - 20, BH // 2), (0, 255, 198), 4, cv2.LINE_AA, tipLength=0.25)
    # Rodri zone between the lines
    zone = ramp(t, 31.4, 32.0)
    if zone > 0:
        ov = img.copy()
        cv2.ellipse(ov, (int(rod[0] - 30), int(rod[1])), (int(115 * eout(zone)), int(190 * eout(zone))), 0, 0, 360, (0, 255, 198), -1, cv2.LINE_AA)
        img = cv2.addWeighted(ov, 0.28, img, 0.72, 0)
    # links Rodri ↔ defence ↔ midfield
    lk = ramp(t, 33.9, 34.7)
    if lk > 0:
        for tgt in (back[1], back[2], mids[0], mids[2]):
            ex = rod[0] + (tgt[0] - rod[0]) * eout(lk); ey = rod[1] + (tgt[1] - rod[1]) * eout(lk)
            cv2.line(img, (int(rod[0]), int(rod[1])), (int(ex), int(ey)), (0, 255, 198), 5, cv2.LINE_AA)
    # opponents between the lines (appear on "واحد في خط النص")
    oa = ramp(t, 29.0, 29.4)
    for p in opp:
        if oa > 0:
            cv2.circle(img, (int(p[0]), int(p[1])), int(15 * oa), (200, 200, 200), -1, cv2.LINE_AA)
            cv2.circle(img, (int(p[0]), int(p[1])), int(15 * oa), (90, 90, 90), 2, cv2.LINE_AA)
            if zone > 0.6:
                d = 11
                cv2.line(img, (int(p[0] - d), int(p[1] - d)), (int(p[0] + d), int(p[1] + d)), (40, 40, 220), 4, cv2.LINE_AA)
                cv2.line(img, (int(p[0] - d), int(p[1] + d)), (int(p[0] + d), int(p[1] - d)), (40, 40, 220), 4, cv2.LINE_AA)
    # Barça players
    appear = lambda k: eout((t - 23.35 - 0.06 * k) / 0.25)
    pts = [gk] + back + [rod] + mids + [st]
    for k, p in enumerate(pts):
        a = appear(k)
        if a <= 0: continue
        r = int(19 * a)
        col = (130, 40, 150) if p is not gk else (60, 200, 60)
        cv2.circle(img, (int(p[0]), int(p[1])), r + 3, (255, 255, 255), -1, cv2.LINE_AA)
        cv2.circle(img, (int(p[0]), int(p[1])), r, col, -1, cv2.LINE_AA)
    # back-line connector
    if appear(5) > 0:
        for a_, b_ in zip(back, back[1:]):
            cv2.line(img, (int(a_[0]), int(a_[1])), (int(b_[0]), int(b_[1])), (255, 255, 255), 2, cv2.LINE_AA)
    # Rodri highlight
    hi = ramp(t, 28.6, 29.0)
    if hi > 0:
        img = ring(img, rod[0], rod[1], 34, 34, hi, th=5)
        pulse = 0.5 + 0.5 * np.sin((t - 28.6) * 6)
        cv2.circle(img, (int(rod[0]), int(rod[1])), int(40 + 8 * pulse), (0, 255, 198), 2, cv2.LINE_AA)
    return img, dict(rod=rod, hl=hl, zone=zone, lk=lk, hi=hi, back=back)

# ---------- render ----------
SEG = [("A", 0.0), ("B", 5.90), ("C", 9.30), ("D", 12.20), ("E", 16.20), ("F", 17.55),
       ("G", 23.30), ("J", 36.10), ("K", 40.35)]
def seg_at(t):
    cur = SEG[0]
    for s in SEG:
        if t >= s[1]: cur = s
    return cur

import os
PREVIEW = [float(v) for v in os.environ.get("PREVIEW", "").split(",") if v]
frames_to_do = [int(round(v * FPS)) for v in PREVIEW] if PREVIEW else range(N)
enc = None if PREVIEW else subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
                        "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium",
                        "-crf", "17", "-pix_fmt", "yuv420p", OUT], stdin=subprocess.PIPE)

for i in frames_to_do:
    t = i / FPS
    name, t0 = seg_at(t)
    if name in "ACEK":
        if name == "A": z = 1.0 + 0.07 * (t / 5.9) + 0.14 * (1 - eout(t / 0.45))   # punch-in on frame 0
        elif name == "C": z = 1.16 + 0.03 * ((t - t0) / 2.9)
        elif name == "E": z = 1.30
        else: z = 1.12 - 0.10 * eout((t - t0) / 0.7)
        fr = face_view(i, z, W, H)
        def deco(d, ov, name=name, t=t, t0=t0):
            if name == "A" and t < 2.35:                         # hook, readable from frame 0
                a = 1 - ramp(t, 2.0, 2.3)
                sc = 1 + 0.18 * (1 - eout(t / 0.22))
                cy = 1300
                f0 = font(F_AR, 100)
                l_, _, r_, _ = ImageDraw.Draw(ov).textbbox((0, 0), "سر دفاع برشلونة؟", font=f0, direction="rtl", language="ar")
                fs = int(100 * min(1.0, 900 / (r_ - l_)) * sc)       # fits 900 px wide at rest
                f = font(F_AR, fs)
                band = Image.new("RGBA", (W, 260), (13, 13, 13, int(170 * a)))
                ov.alpha_composite(band, (0, cy - 130))
                glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
                ImageDraw.Draw(glow).text((W // 2, cy), "سر دفاع برشلونة؟", font=f, fill=YEL + (int(255 * a),), anchor="mm", direction="rtl", language="ar")
                ov.alpha_composite(glow.filter(ImageFilter.GaussianBlur(14)))
                d.text((W // 2, cy), "سر دفاع برشلونة؟", font=f, fill=(255, 255, 255, int(255 * a)), anchor="mm",
                       direction="rtl", language="ar", stroke_width=7, stroke_fill=(0, 0, 0, int(255 * a)))
            if name == "A" and t >= 2.35:
                a = ramp(t, 2.35, 2.7) * (1 - ramp(t, 5.4, 5.85))
                grad = Image.new("L", (1, 420)); grad.putdata([int(200 * (1 - y / 420)) for y in range(420)])
                ov.paste(Image.new("RGBA", (W, 420), (0, 0, 0, 255)), (0, 0), grad.resize((W, 420)).point(lambda v: int(v * a)))
                text(d, W // 2, 150, "BARÇA 2–1 ATLÉTICO", 76, alpha=a, anchor="mm", stroke=2)
                text(d, W // 2, 232, "DEFENCE  •  RODRI", 44, fill=YEL, alpha=a, f=F_XB, anchor="mm", stroke=2)
            if name == "C":
                a = ramp(t, 11.35, 11.6)
                if a > 0: chip(d, 60, 1560 + int(30 * (1 - eout((t - 11.35) / 0.3))), "HANSI FLICK", 52, alpha=a)
        fr = pil_overlay(fr, deco)
    else:
        if name == "B":
            k = min(int((t - t0) * FPS), len(corner) - 1); panel = corner[k].copy()
        elif name == "D":
            panel = corner_freeze.copy()
            m = ramp(t, t0, t0 + 0.3)
            panel = (panel.astype(np.float32) * (1 - 0.25 * m)).astype(np.uint8)
            n = 0
            for li, grp in enumerate(LINES):
                for (x, y) in grp:
                    a = ramp(t, t0 + 0.25 + 0.11 * n, t0 + 0.45 + 0.11 * n); n += 1
                    if a > 0:
                        panel = ring(panel, x * SX, y * SY, 26 * a, 10 * a, a, color=(0, 255, 198), th=3)
                la = ramp(t, 14.2, 14.9)                         # lines on "وكل لاعب في مكانه"
                if la > 0:
                    for (x1, y1), (x2, y2) in zip(grp, grp[1:]):
                        ex, ey = x1 + (x2 - x1) * la, y1 + (y2 - y1) * la
                        cv2.line(panel, (int(x1 * SX), int(y1 * SY)), (int(ex * SX), int(ey * SY)), (255, 255, 255), 3, cv2.LINE_AA)
        elif name == "F":
            if t < 18.06:
                k = min(int((t - t0) * FPS * 0.8), len(cel) - 1); panel = cel[k].copy()
            else:
                lt = t - 18.06
                z = 1.0 + 0.12 * eout(lt / 5.0)
                cx, cy = RODRI[0] * SX, (RODRI[1] + 40) * SY
                M = np.float32([[z, 0, cx - z * cx], [0, z, cy - z * cy]])
                panel = cv2.warpAffine(rodri_freeze, M, (1080, PANEL_H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
                rx, ry = RODRI[0] * SX, RODRI[1] * SY
                rx = cx + z * (rx - cx); ry = cy + z * (ry - cy)
                panel = spotlight(panel, rx, ry + 40, 170 * z, 330 * z, ramp(lt, 0, 0.35))
                panel = ring(panel, rx, ry, 150 * z, 185 * z, ramp(lt, 0.1, 0.7))
                fl = max(0.0, 1 - lt / 0.18)                       # white flash on the freeze
                if fl > 0: panel = cv2.addWeighted(panel, 1 - 0.8 * fl, np.full_like(panel, 255), 0.8 * fl, 0)
        elif name == "G":
            panel, st_ = board(t)
        elif name == "J":
            lt = t - t0
            z = 1.35 + 0.08 * (lt / 4.3)
            cx, cy = RODRI[0] * SX, (RODRI[1] + 60) * SY
            M = np.float32([[z, 0, 540 - z * cx], [0, z, PANEL_H / 2 - z * cy]])
            panel = cv2.warpAffine(rodri_freeze, M, (1080, PANEL_H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
            rx, ry = 540 + z * (RODRI[0] * SX - cx), PANEL_H / 2 + z * (RODRI[1] * SY - cy)
            panel = spotlight(panel, rx, ry + 60, 220, 380, 1.0)
            pul = max([max(0, 1 - abs(t - p - 0.05) / 0.18) for p in PULSES] + [0])
            panel = ring(panel, rx, ry, 190 + 25 * pul, 230 + 25 * pul, 1.0, th=5 + int(4 * pul))
        fr = split_frame(i, t, panel, t0)

        def deco(d, ov, name=name, t=t, t0=t0):
            header(d, t, 5.9 if name == "B" else t0 - 1)
            py = PANEL_Y
            if name == "B":
                chip(d, 28, py + 24, "BARÇA DEFENCE", 34, alpha=ramp(t, t0 + 0.15, t0 + 0.4))
            if name == "D":
                chip(d, 28, py + 24, "ORGANISED", 34, alpha=ramp(t, 12.4, 12.7))
                a = ramp(t, 14.3, 14.6)
                if a > 0: chip(d, 28, py + PANEL_H - 90, "EVERY PLAYER IN POSITION", 34, fg=(255, 255, 255), bg=(20, 20, 20), alpha=a)
            if name == "F" and t >= 18.06:
                lt = t - 18.06
                rx = RODRI[0] * SX
                a = ramp(lt, 0.72, 0.95)                         # second "رودري"
                if a > 0:
                    s = int(118 + 40 * (1 - eout((lt - 0.72) / 0.25)))
                    text(d, 600, py + 120, "RODRI", s, fill=YEL, alpha=a, f=F_XB, stroke=3)
                    chip(d, 606, py + 270, "#16  •  BARÇA PIVOT", 34, fg=(255, 255, 255), bg=(20, 20, 20), alpha=ramp(lt, 1.0, 1.3))
            if name == "G":
                st_ = board(t)[1]
                chip(d, 28, py + 24, "BARÇA SHAPE", 34, alpha=ramp(t, 23.4, 23.7))
                if st_["hl"] > 0.5:
                    x = int(st_["back"][0][0])
                    chip(d, x + 14, py + PANEL_H - 96, "HIGH LINE", 34, alpha=ramp(t, 25.9, 26.2))
                if st_["hi"] > 0:
                    rx_, ry_ = st_["rod"]
                    a = st_["hi"]
                    text(d, rx_, py + ry_ - 66, "RODRI", 46, fill=YEL, alpha=a, f=F_XB, anchor="mm", stroke=3)
                if st_["zone"] > 0.5 and st_["lk"] <= 0:
                    chip(d, 540, py + PANEL_H - 96, "CLOSES THE SPACE", 34, fg=(255, 255, 255), bg=(20, 20, 20), alpha=ramp(t, 31.7, 32.0), anchor="c")
                if st_["lk"] > 0:
                    chip(d, 540, py + PANEL_H - 96, "LINKS MIDFIELD & DEFENCE", 34, fg=(255, 255, 255), bg=(20, 20, 20), alpha=ramp(t, 34.2, 34.5), anchor="c")
            if name == "J":
                pul = max([max(0, 1 - abs(t - p - 0.05) / 0.18) for p in PULSES] + [0])
                a = ramp(t, t0 + 0.5, t0 + 0.8)
                text(d, W // 2, py + PANEL_H - 70, "RODRI", int(104 + 30 * pul), fill=YEL, alpha=a, f=F_XB, anchor="mm", stroke=3)
        fr = pil_overlay(fr, deco)
    if PREVIEW:
        cv2.imwrite(f"{OUT}_{t:05.2f}.jpg", cv2.resize(fr, (540, 960))); continue
    enc.stdin.write(fr.tobytes())
    if i % 150 == 0: print(f"{t:5.1f}s", flush=True)
if enc: enc.stdin.close(); enc.wait()
print("done", N, "frames")
