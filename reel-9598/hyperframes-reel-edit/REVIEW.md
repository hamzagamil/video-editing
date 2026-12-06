# Review — pre-approval

## Gate status (`hyperframes check --json`, CLI 0.10.15)

`ok: true`. Lint, runtime, layout, motion, contrast, craft and audio all report **0 errors**.

Kept on purpose:

| Finding | Why it stays |
|---|---|
| `timeline_track_too_dense` ×1 (captions host) | 21 short caption groups on one track is what word-paced captions are. Splitting them across tracks changes nothing in the render. |
| `outside_safe_zone` ×1 (caption "درجة تانية." near the bottom band) | The caption band sits at 1292 px (~67 % of the height), inside the spec's 64–70 % band. Raising it would put it on the presenter's mouth, because his face sits low in the frame. |
| `text_box_overflow` / `container_overflow` (info, ×2 each) | These are the masked `rise` wrappers, which overflow on purpose during the slide-up. They are clipped by their own mask and checked in the snapshots. |

## End card (added on request)

- Spin Kora identity from the channel skill: #0D0D0D / #C6FF00 / white, Cairo for Arabic, Bebas Neue (OFL, local woff2) for SPIN KORA, LIKE, SUBSCRIBE and @SpinKora. Icons are Material Icons paths (Apache 2.0). The SK ball mark is drawn in SVG for this card; swap in the official logo file if you have one.
- Checked against the YouTube Shorts safe zone (`check --safe-zone shorts`), since this goes to a YouTube channel. Left-biased column x 120–780 keeps clear of the action rail.
- Checker false alarms I verified by rendering the frames: `contrast_aa_failure` on LIKE / SUBSCRIBE (black on lime, measured against the dark backdrop) and `line_unread` on the end-card lines (one empty probe at 44.459 s; the rendered frame there is complete, and every line is on screen 2.0 s or more before the end).

## Measured, not only looked at

- **Speech timing.**
  - whisper.cpp large-v3 with DTW word onsets, snapped to the ends of VAD pauses.
  - Each scene boundary and crop change is keyed to a word id, not to a hand-typed second.
  - The edit keeps 2–5 frames of air (PAD_OUT 3 f, PAD_IN 2 f) and 0.19–0.23 s of each pause. One pause is kept longer on purpose: 0.35 s before "مش مبسوط", for the beat.
- **Cut accounting.**
  - 20 kept segments, 21 removed ranges, all logged with a reason in `timing-map.json`.
  - That is 65.71 s → 41.21 s of speech, plus a 12-frame CTA hold and the 3.75 s Spin Kora end card, for 45.458 s in total.
  - Segment durations are frame-exact, with no overlap (`duplicate_audio_track` is clean).
- **Opening push.** Keyframe diagnostics: scale 1.00 → 1.12, y 0 → −78, 0.70 s, `expo.out`, then a hard cut to G1 at 0.708 s.
- **Audio.**
  - Isolator output is 45 dB speech-to-gap.
  - Final dialogue measures −14.5 LUFS, LRA 5.5, peak −1.0 dBFS. That is within 0.5 LU of the −14 target, set by the approved chain's own `loudnorm`, which was not re-tuned.
  - Sound design: 34 hits from the bundled SFX set, each aligned on its measured transient peak, packed onto separate lanes where they layer. Hits stay inside the voice's momentary-loudness range. The full mix measures −14.4 LUFS integrated, true peak −1.0 dBFS. There is no music.
- **Font.** In headless Chromium all five Cairo weights (400/600/700/800/900) load from `assets/fonts` with Arabic unicode ranges. No system font is involved; the box has no Arabic font installed at all.

## Looked at

- **Snapshots:**
  - The push.
  - Both frames of every visible jump cut, ±1 frame (12 seams).
  - Each scene's midpoint and its completed state.
  - The final frame.
- **Findings:**
  - Hard cuts land cleanly with an obvious crop step: 1.00 ↔ 1.08 ↔ 1.15, never two adjacent cuts at the same scale.
  - No flash frames or blank frames at scene edges.
  - Arabic shapes correctly with joined letters, right-to-left order and the hamza forms إ / أ.
  - Captions never cover the eyes or mouth.

## Creative calls

- **Cut:**
  - The opening "السلام عليكم" and its 2 s pause.
  - The abandoned sentence "الأهلي ما بيتقاسش بالبطولة… الدوري ولا بطولة…": it is said again correctly 4 s later, and keeping both would read as a contradiction.
- **Kept:** "يا ريت بنقول درجة تانية", even though it repeats the words, because the repetition is the joke (sarcasm). It plays on the presenter, not graphics, so his face carries it.
- **G4 is the longest interlude** (4.6 s), because it holds the line the whole reel is about ("second tier").
- **"مبروك"** gets the cool teal highlight rather than orange, because it is grudging, not celebratory.
- **CTA:** "اكتب رأيك في التعليقات" is a generic engagement line. It adds no fact and no brand; remove it if you don't want a call to action.

## Weakest shot

**A5, 30.0–34.9 s: "لكن هو مبروك. والواحد يحاول يتقبل".**
- It is 4.9 s of the presenter with only one crop step.
- The source is darkest here, with street-light flares across the back window, and the denoised picture is soft.
- It works because his delivery is resigned, but it is the place where a viewer is most likely to drift.
- If you want it tighter, I can add a crop step on "يحاول" or bring G6 in 0.3 s earlier.

## Open risks

- "أبطال" and "إن هو" are medium-confidence words, said fast and half-swallowed. "أبطال" appears as the G5 label "الأبطال"; "إن هو" appears only in `captions.srt`. Tell me if he said something else.
- Final mux loudness (voice plus SFX) gets measured again on the delivery render.
