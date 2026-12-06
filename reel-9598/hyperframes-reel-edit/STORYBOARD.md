# Storyboard — 41.833 s, 1080×1920, 24 fps

- Output times are post-trim (see `timing-map.json`).
- **World A** is the presenter, with hard cuts and crop states set on the untimed wrapper `#aroll-cam`, never on the clip.
- **World B** is a full-screen paper interlude. Each has one monochrome symbolic object, large Arabic kinetic type and no captions.
- The voice stays continuous under World B; the pictures cut, the audio never does.

| # | Out time | World | Spoken (verbatim, verified) | Visual |
|---|---|---|---|---|
| A0 | 0.000–0.708 | A | "حاجة سريعة" | Opening push 1.00 → 1.12 in 0.70 s (`expo.out`, origin 50% 64%, y 0 → −78). Caption "حاجة سريعة على". |
| **G1** | 0.708–3.208 | B | "على الماتش، الأهلي النهارده. بصراحة" | **Ticket.** Kicker "على الماتش"; hero "الأهلي" rises at 206 px; ticket stub draws in with "النهارده"; orange stamp hits on "النهارده" (soft click); tail "بصراحة…". |
| A1 | 3.208–6.583 | A @1.08 | "الواحد كان بيتفرج وهو مش بالع ليه وكده." | Medium-close. Captions "الواحد كان بيتفرج" / "وهو **مش** بالع" / "ليه وكده.". |
| **G2** | 6.583–9.208 | B | "مش إن الأهلي وحش ولا الأهلي حلو، بس الأهلي…" | **Balance scale.** Beam tilts 5° on "وحش", returns level on "حلو"; "ولا" sits at the pivot. Kicker "مش إن الأهلي". |
| A2 | 9.208–11.417 | A @1.00 → 1.15 | "مش ده… مش دي البطولة بتاعتك يا أهلي." | Wide, then a hard punch to 1.15 on "مش دي" (9.83). Caption highlight "**أهلي**". |
| **G3** | 11.417–13.417 | B | "مش دي اللي إنت بتقيس بيها مستواك." | **Ruler.** Ticks draw in; an orange marker slides along; hero "مستواك" at 230 px. |
| A3 | 13.417–15.250 | A @1.08 | "يعني كان أنا قاعد أتفرج:" | Captions "يعني كان أنا" / "قاعد أتفرج:". |
| **G4** | 15.250–19.875 | B | "كونفدرالية إيه وبطولة إيه، اللي على طول بنقول درجة تانية." | **Two-step podium (١ / ٢).** "كونفدرالية إيه" → "وبطولة إيه" → "اللي على طول بنقول"; a "الكونفدرالية" card drops onto step ٢, which turns orange; hero "درجة تانية" (click). |
| A4 | 19.875–27.625 | A @1.00 → 1.15 → 1.08 | "يا ريت بنقول درجة تانية. أنا مش متقبل مكانة الأهلي دي. الأهلي لازم سريعًا يرجع آه لمكانته." | Wide for the sarcastic "يا ريت…"; punch to 1.15 on "مكانة الأهلي دي" (24.84); settle to 1.08 on "الأهلي لازم سريعًا…". Highlights "**تانية**", "**مكانة**", "**لمكانته**". |
| **G5** | 27.625–30.000 | B | "الأهلي بيتقاس ببطولة الدوري أو أبطال." | **Two cups.** "الأهلي بيتقاس" / "ببطولة"; the league cup and the champions star cup fill from 18 % to full on their words, with "أو" between (click on "الدوري"). |
| A5 | 30.000–34.917 | A @1.00 → 1.08 | "لكن هو مبروك. والواحد يحاول يتقبل" | Wide for "لكن هو **مبروك**." (cool highlight); 1.08 on "والواحد يحاول **يتقبل**". |
| **G6** | 34.917–37.125 | B | "إن هو في… الأهلي في الكونفدرالية." | **Standings table.** Blank rows; an "الأهلي" row slides into a lower slot; hero "الكونفدرالية". |
| A6 | 37.125–39.500 | A @1.00 → 1.15 | "لكن ما عنديش حاجة أقولها غير إني" | Wide, then a punch to 1.15 on "غير **إني**" (39.43). |
| **G7** | 39.500–41.833 | B | "مش مبسوط يعني. سلام." | **CTA speech bubble.** Bubble path draws; hero "مش" / "مبسوط" (orange); "وانت؟ اكتب رأيك في التعليقات" lands on "يعني"; soft pop. Holds 15 frames after "سلام." |

## Ratio and rhythm

- Presenter 23.167 s (55.4 %), graphics 18.667 s (44.6 %).
- 7 World B scenes; the longest presenter stretch is A4 at 7.75 s, with three crop states.
- Every World B scene starts 1–2 frames before its first word (`ws(n) − 0.02…0.04`) and ends just before the next spoken beat, so the cut lands on speech.

## Captions (World A only)

- 1–4 words per group, centre at y ≈ 1292–1340 (67–70 % of frame height), Cairo 800, cream.
- At most one highlighted word per group: orange `#FF8A3D` for emphasis, teal `#62C6CF` for the ironic "مبروك".
- Words fade 0.5 → 1 as spoken. No captions while World B is on screen.
