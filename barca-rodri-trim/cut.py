"""Pause/stumble trim for the Barça defence + Rodri clip (IMG_9527).

Speech regions come from Silero VAD (threshold 0.35) on the 16 kHz mono track.
Gaps longer than MAX_GAP are shortened (PAD_OUT kept after speech, PAD_IN before);
the stumble "وفي كل … كل حتة" + 4 s silence (18.08 → 27.01) is removed entirely.

Usage: python3 -I cut.py <input.mp4> <output.mp4>
"""
import subprocess, sys

SPEECH = [(0.74, 6.30), (6.82, 7.87), (9.15, 11.04), (12.86, 15.36), (16.03, 16.86),
          (17.38, 18.08),
          # 18.30–23.10: "وفي كل … كل حتة" — stumble, dropped
          (27.01, 27.68), (28.16, 28.99), (29.66, 31.04), (31.81, 32.32),
          (33.70, 37.89), (38.53, 41.63), (42.11, 44.10), (44.77, 46.78), (47.14, 48.61),
          (48.96, 51.49), (51.81, 52.77), (53.12, 55.78), (56.58, 56.99)]
MAX_GAP, PAD_OUT, PAD_IN = 0.40, 0.17, 0.10
KEEP_BEAT = {32.32: 0.45}        # short beat before the repeated "رودري"
FPS = 30

def fr(t): return round(t * FPS) / FPS

keep, cur_start = [], max(0.0, SPEECH[0][0] - 0.25)
for (a, b), (c, d) in zip(SPEECH, SPEECH[1:]):
    gap = c - b
    beat = KEEP_BEAT.get(b)
    if beat:
        keep.append((cur_start, b + beat / 2)); cur_start = c - beat / 2
    elif gap > MAX_GAP:
        keep.append((cur_start, b + PAD_OUT)); cur_start = c - PAD_IN
keep.append((cur_start, min(57.40, SPEECH[-1][1] + 0.35)))
keep = [(fr(a), fr(b)) for a, b in keep]

src, out = sys.argv[1], sys.argv[2]
expr = "+".join(f"between(t,{a:.4f},{b - 0.001:.4f})" for a, b in keep)
fc = (f"[0:v]select='{expr}',setpts=N/FRAME_RATE/TB[v];"
      f"[0:a]aselect='{expr}',asetpts=N/SR/TB,"
      "highpass=f=90,afftdn=nr=10:nf=-30,loudnorm=I=-14:TP=-1.5:LRA=11[a]")
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src,
                "-filter_complex", fc, "-map", "[v]", "-map", "[a]",
                "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                "-r", str(FPS), "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                "-movflags", "+faststart", out], check=True)
total = sum(b - a for a, b in keep)
print(f"{len(keep)} segments, {total:.2f}s kept of 57.40s")
for a, b in keep: print(f"  {a:6.2f} – {b:6.2f}")
