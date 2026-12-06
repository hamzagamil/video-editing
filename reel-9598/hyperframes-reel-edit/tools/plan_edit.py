"""Silence-trim planner -> timing-map.json, transcript.json (output-time words kept in the edit).

Keeps the speech from "حاجة" (w2) to "سلام" (w107). Inside it:
- pauses (work/pauses.json) longer than MIN_CUT are shortened to PAD_OUT of room after the speech
  and PAD_IN before the next word; shorter pauses stay untouched;
- one restarted sentence is cut whole (CUTS);
- the beat before the payoff "مش مبسوط" keeps a longer pause (KEEP_LONGER).
All cut points sit on the 24 fps frame grid of the source.
Usage: python3 -I tools/plan_edit.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FPS = 24
SRC_DUR = 65.7083
words = json.load(open(ROOT / "work/transcript_full.json"))
P = json.load(open(ROOT / "work/pauses.json"))["pauses"]
pauses = []
for a, b in P:
    if pauses and a - pauses[-1][1] <= 0.06:
        pauses[-1][1] = b
    else:
        pauses.append([a, b])

FIRST, LAST = 2, 107
MIN_CUT = 0.25
PAD_OUT = 0.125      # 3 frames of room after speech
PAD_IN = 0.083       # 2 frames before the next word
def pause_at(t):
    return next(p for p in pauses if p[0] <= t <= p[1])

# explicit source cuts, from the pause before the restart to the pause after it (start, end, why)
CUTS = [
    (pause_at(40.2)[0] + PAD_OUT, pause_at(44.1)[1] - PAD_IN,
     "restarted sentence 'الأهلي ما بيتقاسش بالبطولة… الدوري ولا بطولة…' (said again right after)"),
]
KEEP_LONGER = {round(pause_at(62.2)[0], 2): 0.34}   # beat before the payoff 'مش مبسوط'


def fr(t):
    return round(round(t * FPS) / FPS, 4)

src_in = fr(words[FIRST]["start"] - 0.06)
src_out = fr(min(SRC_DUR, words[LAST]["end"] + 0.12))

gaps = []   # removed source intervals inside [src_in, src_out]
for a, b in pauses:
    if a < src_in or a >= src_out:
        continue
    if any(ca - 0.01 <= a and b <= ce + 0.01 for ca, ce, _ in CUTS):
        continue
    dur = b - a
    keep = KEEP_LONGER.get(round(a, 2))
    if keep:
        ga, gb = a + keep * 0.6, b - keep * 0.4
    elif dur > MIN_CUT:
        ga, gb = a + PAD_OUT, b - PAD_IN
    else:
        continue
    ga, gb = fr(ga), fr(min(gb, src_out - 2 / FPS))
    if gb - ga >= 2 / FPS:
        gaps.append((ga, gb, f"pause {dur:.2f}s -> kept {dur - (gb - ga):.2f}s"))
CUT_GAPS = [(fr(ca), fr(ce), why) for ca, ce, why in CUTS]
gaps += CUT_GAPS
gaps.sort()

ranges, cur = [], src_in
for ga, gb, _ in gaps:
    if ga >= src_out:
        continue
    if ga > cur:
        ranges.append([cur, ga])
    cur = max(cur, gb)
ranges.append([cur, src_out])

segs, tf = [], 0
for i, (a, b) in enumerate(ranges):
    fa, fb = round(a * FPS), round(b * FPS)
    n = fb - fa
    o0, o1 = round(tf / FPS, 4), round((tf + n) / FPS, 4)
    segs.append({"id": f"a{i + 1:02d}", "src_start": round(fa / FPS, 4), "src_end": round(fb / FPS, 4),
                 "out_start": o0, "out_end": o1,
                 "duration": round(o1 - o0, 4), "frames": n, "src_frame_in": fa, "out_frame_in": tf})
    tf += n
total = round(tf / FPS, 4)

def to_out(ts):
    for s in segs:
        if s["src_start"] - 1e-6 <= ts <= s["src_end"] + 1e-6:
            return round(s["out_start"] + ts - s["src_start"], 3)
    for s in segs:
        if ts < s["src_start"]:
            return s["out_start"]
    return total

cut_ids = set()
for ca, ce, _ in CUTS:
    for w in words:
        if ca <= w["start"] < ce:
            cut_ids.add(w["id"])
out_words = []
for w in words[FIRST:LAST + 1]:
    if w["id"] in cut_ids:
        continue
    o0, o1 = to_out(w["start"]), to_out(w["end"])
    out_words.append({"id": w["id"], "text": w["text"], "start": o0, "end": max(o1, round(o0 + 0.06, 3)),
                      "src_start": w["start"], "src_end": w["end"]})

removed = [{"src_start": 0.0, "src_end": src_in, "why": "greeting 'السلام عليكم' and the pause after it"}]
removed += [{"src_start": a, "src_end": b, "why": why} for a, b, why in gaps
            if (a, b, why) in CUT_GAPS or not any(ca <= a and b <= ce for ca, ce, _ in CUT_GAPS)]
removed.append({"src_start": src_out, "src_end": SRC_DUR, "why": "tail after the last word"})
tm = {"fps": FPS, "source": "rawreel.mp4", "source_duration": SRC_DUR,
      "output_duration_speech": total, "segments": segs, "removed": removed,
      "words_output": out_words}
json.dump(tm, open(ROOT / "timing-map.json", "w"), ensure_ascii=False, indent=1)
json.dump([{"id": w["id"], "text": w["text"], "start": w["start"], "end": w["end"]} for w in out_words],
          open(ROOT / "transcript.json", "w"), ensure_ascii=False, indent=1)
print(f"{len(segs)} segments, speech output {total}s (source {src_in}-{src_out}), removed {round(SRC_DUR - total, 2)}s")
for w in out_words:
    print(f'{w["id"]}:{w["text"]}@{w["start"]:.2f}', end="  ")
print()
