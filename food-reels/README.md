# Food reels: smash, twister, waffle

Three 9:16 reels (1080x1920, 30fps) cut from raw phone footage.
The original phone audio (talking, room noise) is removed. Each reel now has a sound-effects track (see Sound below).
`out/reel_*_sfx.wav` is the same track as a separate file, for mixing a voiceover or music on top.

| Reel | File | Source |
|---|---|---|
| Smash burger | `out/reel_smash.mp4` | IMG_9665 (7 min, low-res copy) |
| Twister | `out/reel_twister.mp4` | IMG_9667 + wrap/bag shots from the 2nd half of IMG_9668 |
| Waffle | `out/reel_waffle.mp4` | IMG_9668 (first 47 s) |

`out/reel_*_cuts.txt` lists every cut: where it sits in the reel, the source timecode and the speed.

## Edit notes
- **Smash:** the frozen-meat struggle is cut: the long presses with steam at 0:21–0:45, 1:15–1:35, 2:06–2:28 and 2:40–2:51.
  Only the one clean smash at 1:10–1:13 is kept. The reel opens on the finished cheesy burger as a hook and ends on the cheese pull.
- **Twister:** tortilla, cheese, sauce, lettuce, crispy chicken, roll, griddle, paper wrap, bag.
- **Waffle:** the footage never shows the finished waffle. The reel covers batter, iron, butter and the filled iron.
- Every clip is stabilised (vidstab), graded warmer and punchier, and gets a slow push-in. The smash source is only 268x480, so it is denoised and sharpened before upscaling.
- Arabic text uses the Cairo font. Each reel has a title, short step labels and a closing "اطلبه دلوقتي".

## Sound
- Real sizzle is taken from the source clips only where it is clean: the smash on the griddle, twister toasting, knife, paper wrap, and butter on the waffle iron.
  It is band-passed above about 1 kHz so voices and hum drop out, then time-stretched to the clip speed.
- Made with code: whooshes on key cuts, a deep impact on the smash, a sizzle bed under quiet griddle shots, and a two-note chime on "اطلبه دلوقتي".
- `tools/sfx/pop.mp3` is reused from hyperframes-reel-edit for the text pop-ins.
- The stem is levelled to about −18 LUFS with true peak at −2 dB, which leaves room for music or voice.

## Rebuild
```
python3 tools/build.py            # all three
python3 tools/build.py smash      # one
python3 tools/sfx.py              # sound for all three (run after build.py; video is stream-copied)
```
The cut lists and overlay texts are at the top of `tools/build.py`.
