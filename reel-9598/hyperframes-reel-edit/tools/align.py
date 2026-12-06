"""Build the verified word-level transcript (source time) -> transcript.json, work/transcript_full.json.

Text: Egyptian Arabic, reviewed by hand against two whisper.cpp large-v3 passes (raw audio and
denoised audio) plus context-prompted re-runs of the doubtful stretches (work/chunks/).
Timing: whisper.cpp DTW token times (-dtw large.v3): a word starts at its first token's DTW time;
it ends at the next word's start, or earlier where a speech pause (work/pauses.json) begins.

Usage: python3 -I tools/align.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ons = json.load(open(ROOT / "work/wh_clean_onsets.json"))       # [text, onset, [token onsets]]
P = json.load(open(ROOT / "work/pauses.json"))["pauses"]
# merge pauses split by <= 60 ms of noise
pauses = []
for a, b in P:
    if pauses and a - pauses[-1][1] <= 0.06:
        pauses[-1][1] = b
    else:
        pauses.append([a, b])

# (verified text, ASR word indexes it covers). Corrections vs raw ASR noted.
WORDS = [
    ("السلام", [0]), ("عليكم،", [1]),
    ("حاجة", [2]), ("سريعة", [3]), ("على", [4]), ("الماتش،", [5]), ("الأهلي", [6]),
    ("النهارده.", [7]), ("بصراحة", [8]),
    ("الواحد", [9]), ("كان", [10]), ("بيتفرج", [11]), ("وهو", [12]), ("مش", [13]),
    ("بالع", [14]), ("ليه", [15]), ("وكده.", [16]),
    ("مش", [17]), ("إن", [18]),                    # ASR: "اجد" / "بشأن"
    ("الأهلي", [19]), ("وحش", [20]),               # clean pass: "واحش"
    ("ولا", [21]), ("الأهلي", [22]), ("حلو،", [23]),
    ("بس", [24]), ("الأهلي…", [25]), ("مش", [26]), ("ده…", [27]),   # false start, cut in the edit
    ("مش", [28]), ("دي", [29]), ("البطولة", [30]), ("بتاعتك", [31]), ("يا", [32]),
    ("أهلي.", [33]),
    ("مش", [34]), ("دي", [35]), ("اللي", [36]), ("إنت", [37]), ("بتقيس", [38]),
    ("بيها", [39]), ("مستواك.", [40]),             # clean pass: "مستوى"
    ("يعني", [41]), ("كان", [42]), ("أنا", [43]),
    ("قاعد", [44]),                                # ASR: "اعود" (Egyptian 'a'id)
    ("أتفرج:", [45]),
    ("كونفدرالية", [46, 47]),                      # ASR: "كنت فدرالية" / "في دريلية"
    ("إيه", [48]), ("وبطولة", [49]), ("إيه،", [50]),
    ("اللي", [51]), ("على", [52]), ("طول", [53]), ("بنقول", [54]), ("درجة", [55]),
    ("تانية.", [56]),
    ("يا", [57]), ("ريت", [58]), ("بنقول", [59]), ("درجة", [60]), ("تانية.", [61]),
    ("أنا", [62]), ("مش", [63]), ("متقبل", [64]), ("مكانة", [65]), ("الأهلي", [66]),
    ("دي.", [67]),
    ("الأهلي", [68]), ("لازم", [69]), ("سريعًا", [70]), ("يرجع", [71]), ("آه", [72]),
    ("لمكانته.", [73]),
    ("الأهلي", [74]), ("ما", [75]), ("بيتقاسش", [76]), ("بالبطولة…", [77]),   # restarted sentence,
    ("الدوري", [78]), ("ولا", [79]), ("بطولة…", [80]),                         # cut in the edit
    ("الأهلي", [81]), ("بيتقاس", [82]), ("ببطولة", [83]), ("الدوري", [84]), ("أو", [85]),
    ("أبطال.", [86, 87]),                          # ASR: "طال اطلاق" / "طالعة"; prompted re-run: "أبطال"
    ("لكن", [88]), ("هو", [89, 90]),               # ASR: "احنا مو" / "هم هو"
    ("مبروك.", [91]),
    ("والواحد", [92]), ("يحاول", [93]), ("يتقبل", [94]),
    ("إن", [95]),                                  # raw pass: "انه"; clean pass: "اللي"
    ("هو", [96]), ("في…", [97]), ("الأهلي", [98]), ("في", [99]),
    ("الكونفدرالية.", [100]),                      # ASR: "كونفدرال"
    ("لكن", [101]), ("ما عنديش", [102]),           # ASR: "واتيش" / "عنديش"
    ("حاجة", [103]), ("أقولها", [104]), ("غير", [105]),
    ("إني", [106]),                                # ASR: "اللي"
    ("مش", [107]), ("مبسوط", [108]), ("يعني.", [109]),
    ("سلام.", [110]),
]
used = [i for _, ix in WORDS for i in ix]
assert used == list(range(len(ons))), "every ASR word mapped once, in order"

out = []
for k, (text, ix) in enumerate(WORDS):
    st = ons[ix[0]][1]
    # DTW onsets can land just before a pause that the word actually follows: snap to its end
    for a, b in pauses:
        if st - 0.02 <= a <= st + 0.12 and b - a >= 0.15:
            st = b - 0.03
            break
    out.append({"id": f"w{k}", "text": text, "start": round(st, 3)})
for k, w in enumerate(out):
    nxt = out[k + 1]["start"] if k + 1 < len(out) else 65.70
    end = nxt - 0.02
    for a, b in pauses:
        if w["start"] + 0.12 < a < nxt:
            end = min(end, a + 0.04)
            break
    w["end"] = round(max(end, w["start"] + 0.08), 3)
json.dump(out, open(ROOT / "work/transcript_full.json", "w"), ensure_ascii=False, indent=1)
print(len(out), "words")
print(" ".join(f'{w["id"]}:{w["text"]}[{w["start"]:.2f}-{w["end"]:.2f}]' for w in out))
