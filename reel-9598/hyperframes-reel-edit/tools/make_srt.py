"""captions.srt for the edited reel (output time) from transcript.json.
Cues break at sentence punctuation, an ellipsis, a gap over 0.35 s, or 6 words.
Usage: python3 -I tools/make_srt.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
words = json.load(open(ROOT / "transcript.json"))

def ts(t):
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"

cues, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    nxt = words[i + 1] if i + 1 < len(words) else None
    brk = (w["text"][-1] in ".،؟:…" or len(cur) >= 6 or nxt is None or nxt["start"] - w["end"] > 0.35)
    if brk:
        cues.append(cur)
        cur = []
out = []
for k, c in enumerate(cues, 1):
    end = c[-1]["end"]
    if k < len(cues):
        end = min(end + 0.2, cues[k][0]["start"])
    out.append(f"{k}\n{ts(c[0]['start'])} --> {ts(end)}\n" + " ".join(w["text"] for w in c) + "\n")
(ROOT / "captions.srt").write_text("\n".join(out), encoding="utf-8")
print(len(cues), "cues")
