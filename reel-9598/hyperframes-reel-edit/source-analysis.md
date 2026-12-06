# Source analysis — IMG_9598

## Metadata (ffprobe, `../rawreel.mp4`, read-only copy of the upload)

| | |
|---|---|
| Container | MP4, 65.712 s, 11.97 MB, 1.46 Mb/s |
| Video | H.264, coded 1280×720, display-matrix rotation −90° → **720×1280 portrait**, 24 fps (24/1) |
| Audio | AAC, 48 kHz stereo, 129 kb/s |
| Loudness (raw) | −13.2 LUFS integrated, LRA 2.8 LU, true peak −0.7 dBFS |

The low LRA on the raw track is the noise floor, not good compression: the car's road and engine noise sits close to speech level the whole time, so the gaps between phrases never fall quiet. ffmpeg `silencedetect` found no silences at all on the raw track.

## Picture

- Night, interior of a moving car. The phone is held low on the dashboard side, the presenter is in the driver/passenger seat, and the camera looks slightly up.
- Warm, dim key light (cabin light) plus passing street lights: brief cool flares cross the back window (visible e.g. at output 33.9 s and 39.4 s).
- Mild sensor noise and soft focus. Proxy treatment is a light `hqdn3d=1.2:1.2:4:4` plus a lanczos upscale to 1080×1920, with no grade beyond that.
- Face position, measured on the contact sheet (normalised to the frame):
  - Centre x ≈ 0.50.
  - Eyes y ≈ 0.455, chin ≈ 0.65.
  - The face sits low, and the beard and chest fill the lower third.
  - Crop scales therefore pivot at `50% 64%`, with a small upward lift per scale (0 / −52 / −78 / −100 px) so punch-ins keep the eyes in the upper-middle band.
- Seat belt diagonal and the hood strings of a red hoodie. No logos, people or text in the background.

## Noise analysis

Spectrograms are `work/sheets/spec_compare.png` (raw vs RNNoise) and `work/sheets/spec_iso.png` (isolator).

| Stage | Speech level vs gap level | Gaps | Integrated |
|---|---|---|---|
| Raw | ~10 dB separation | road rumble < 300 Hz + broadband hiss | −13.2 LUFS |
| RNNoise (tried first, rejected) | ~12 dB | audible pumping, hiss still present | — |
| **Inworld Voice Isolator v1 (offline)** | **~45 dB** | −74 to −79 dB | −22.1 LUFS |
| Isolated + approved clarity chain | — | — | **−14.5 LUFS, LRA 5.5, peak −1.0 dBFS** |

- The isolator ran locally on the 48 kHz mono mix: `denoiser.safetensors`, sha256 `647335a6…0ae53`, revision `9b0285b3`.
- It took 735 s on CPU. Output duration equals input (65.7267 s), so lip-sync is preserved.
- The clarity chain is the skill's approved one, unchanged (see `tools/make_media.sh`).

## Silences (band-limited VAD on the isolated voice)

Method:
- 250 Hz–4 kHz band, 10 ms RMS envelope.
- Threshold −48 dB; speech p80 is −22.9 dB.
- Runs ≥ 0.15 s count as pauses.

Output: `work/pauses.json`, 24 pauses, in source seconds:

```
0.00–1.45   1.91–4.17   6.21–7.33   7.82–8.94   11.14–11.55 12.55–14.29
17.42–17.86 19.15–20.12 21.94–23.20 27.71–28.18 31.11–32.15 35.54–37.39
39.91–40.93 43.92–44.30 46.36–48.24 49.28–50.87 51.50–51.68 53.47–54.38
55.06–55.50 57.36–59.12 59.54–60.14 61.76–62.57 63.32–64.51 64.99–65.72
```

The longest are 1.88, 1.85, 1.76 and 1.74 s, which are thinking pauses typical of talking while riding.

## Content

One speaker, Egyptian Arabic, unscripted reaction to an Al Ahly match. It is a take with one false start: the sentence "الأهلي ما بيتقاسش بالبطولة… الدوري ولا بطولة…" is abandoned and re-said straight after as "الأهلي بيتقاس ببطولة الدوري أو أبطال."

Semantic beats:

1. **Hook:** "حاجة سريعة على الماتش، الأهلي النهارده." This is a quick take on today's match.
2. **Mood:** he watched it without being able to swallow it ("مش بالع ليه وكده").
3. **Thesis:** it's not that Ahly is bad or good; this is not your competition ("مش دي البطولة بتاعتك يا أهلي"), and not the one you measure your level by.
4. **Mockery:** the Confederation Cup is what "we always called second tier", and he wishes they'd still call it that.
5. **Demand:** he doesn't accept Ahly's current place; Ahly must return to its standing quickly.
6. **Measure:** Ahly is measured by the league or the Champions League.
7. **Concession:** congratulations anyway, and you try to accept that Ahly is in the Confederation.
8. **Close:** "ما عنديش حاجة أقولها غير إني مش مبسوط يعني. سلام."

Transcript confidence is in `transcript.json` and `BRIEF.md`:
- High for most words.
- Medium for "أبطال" (the ASR heard "طال/طالعة"; a prompted re-run gave "أبطال") and for "إن هو" (soft, half-swallowed).
- No other names, scores or facts are stated, and none are added.
