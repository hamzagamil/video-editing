"""Speech-activity pauses for the dialogue.

Reads a dialogue WAV (default: work/iso/isolated.wav if it exists, else work/dialogue_processed.wav),
computes a 10 ms RMS envelope in the speech band (250 Hz - 4 kHz) and writes every run of at least
0.15 s below the threshold to work/pauses.json as [start, end] seconds (source time).
The raw track never goes silent (road noise); on the isolated voice the pauses fall to about
-70..-95 dB, so -48 dB in the speech band marks them cleanly. Usage: python3 -I tools/vad.py [wav] [threshold_db]
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
iso = ROOT / "work/iso/isolated.wav"
wav = Path(sys.argv[1]) if len(sys.argv) > 1 else (iso if iso.exists() else ROOT / "work/dialogue_processed.wav")
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav), "-af", "highpass=f=250,lowpass=f=4000",
                      "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
w = 160
n = len(x) // w
env = 20 * np.log10(np.sqrt((x[: n * w].reshape(n, w) ** 2).mean(1)) + 1e-9)
env = np.convolve(env, np.ones(3) / 3, "same")
speech_level = float(np.percentile(env, 80))
thr = float(sys.argv[2]) if len(sys.argv) > 2 else -48.0 if wav.name == "isolated.wav" else -21.0
low = env < thr
runs, i = [], 0
while i < n:
    if low[i]:
        j = i
        while j < n and low[j]:
            j += 1
        if (j - i) * 0.01 >= 0.15:
            runs.append([round(i * 0.01, 2), round(j * 0.01, 2)])
        i = j
    else:
        i += 1
json.dump({"source": wav.name, "threshold_db": round(thr, 1), "speech_p80_db": round(speech_level, 1),
           "pauses": runs}, open(ROOT / "work/pauses.json", "w"), indent=1)
print(f"{wav.name}: thr {thr:.1f} dB, {len(runs)} pauses")
print(runs)
