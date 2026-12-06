# Delivery report — final_reel.mp4

| | |
|---|---|
| File | `final_reel.mp4` (35.4 MB; kept out of git with the rest of the media) |
| Video | H.264 High, yuv420p, 1080×1920, 24 fps (source rate), 6.0 Mb/s |
| Audio | AAC-LC 48 kHz stereo, 186 kb/s |
| Duration | 45.458 s (source 65.71 s) |
| Loudness | −14.4 LUFS integrated, LRA 3.1 LU, true peak −1.0 dBFS |
| Checks | full decode clean; 0 black frames |

Two stills are detected, both intended: the "مش مبسوط" card holding after its last line (40.0 s) and the end card holding on the channel name (43.5 s).

## Edit

- **Removed:** 21 ranges, all listed in `timing-map.json`.
  - The opening greeting.
  - 19 long pauses, each trimmed to about 0.2 s, except one kept at 0.35 s before "مش مبسوط".
  - The restarted sentence (40.04–44.21 s in the source).
  - The tail after the last word.
- **Structure:**
  - 7 paper graphic scenes and the Spin Kora end card.
  - Presenter 51.0 % of the running time, graphics 49.0 %.
  - Captions in groups of 1–4 words, only while the presenter is on screen.
- **Sound design:** 34 effects from the bundled HyperFrames set, each aligned on its measured transient peak. No music.

## Dependencies

- **Voice:** Inworld Voice Isolator v1, offline model, run locally (`denoiser.safetensors`, sha256 `647335a6…0ae53`), followed by the approved clarity chain unchanged.
- **Fonts, local woff2, OFL:** Cairo 400/600/700/800/900 and Bebas Neue 400.
- **Icons:** Material Icons paths (Apache 2.0).
- **Runtime:** GSAP (vendored); HyperFrames CLI 0.10.15.

## Validation

- `hyperframes check --safe-zone shorts`: ok, 0 errors.
- Warnings kept on purpose are listed in `REVIEW.md`:
  - The caption band.
  - The caption host density.
  - Two checker false alarms on the end card, confirmed visually.

## Not done

**YouTube upload.** The only posting connector (Posty) failed to connect in this session (the proxy refused it). The ready-to-paste title, description, tags and pinned comment are in `YOUTUBE.md`.
