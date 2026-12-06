# BRIEF — "الأهلي… مش مبسوط" reel (Arabic, 9:16)

## Source
- `../rawreel.mp4` — read-only copy of the supplied `IMG_9598_تصغير.mp4` (never modified).
- One presenter, handheld selfie at night in a moving car (passenger side, seat belt on), Egyptian
  Arabic monologue, 65.7 s. Compressed iPhone export: H.264 720×1280 (rotated), ~24 fps, AAC stereo.

## Request (person's words)
"ظبطه وعدل الصوت والسكتات وشيل اي وش ونويز" — edit it, fix the sound and the silences, remove
any hiss and noise. Plus the full editorial brief (World A presenter / World B paper interludes).
Mid-task the person supplied the **voice-isolator** skill ("استخدم ده"): the dialogue is cleaned with
the Inworld Voice Isolator offline model, then the skill's approved clarity treatment.

## Deliverable
- 1080×1920, 24 fps (source-native), H.264 + AAC MP4 → `final_reel.mp4` after Studio approval.
- HyperFrames 0.10.15 is the source of truth: root `index.html` with source-range `<video>` clips,
  one caption host, one sub-composition per graphic scene.

## Story (what the speaker says)
A quick reaction to today's Al Ahly match: he watched it without being able to stomach it. It's not
that Ahly were bad or good — this is simply not *your* tournament, Ahly, not the one you measure
your level by. Confederation Cup, what tournament is that — the one we always call second tier.
He does not accept this standing for Ahly; it has to return to its place quickly. Ahly is measured
by the league or the Champions League. Congratulations anyway — one tries to accept that Ahly is in
the Confederation Cup — but he has nothing to say except: not happy.

## Edit intent
- Silence-trimmed hard-cut edit, presenter ↔ full-screen editorial interludes (~55/45), boundaries
  chosen by meaning.
- Hook: presenter + fast push-in on "حاجة سريعة على…", hard cut to the matchday scene on "الماتش".
- World A: natural footage (no grade beyond a light temporal denoise for the upscale), three crop
  states 1.00 / 1.08 / 1.15 with motivated punches; small 1–3-word captions at ~66–70 % height.
- World B: warm paper, one monochrome object per scene drawn in SVG/CSS from the transcript
  (match ticket, balance scale, ruler, two-tier podium, two plinths, standings table, comment bubble),
  huge Cairo Arabic keyword + small context, progressive assembly on the spoken word.
- No logos (no club crest), no brand, no watermark, no music, no stock media, no invented facts
  or scores. Voice-only, −14 LUFS, ≤ −1 dBTP.
- The speaker gives no CTA; the closing card turns his last words "مش مبسوط" into the keyword with
  "وانت؟ اكتب رأيك في التعليقات".
