# Sketch Playground 3D — landing page and visual identity

Objective: a landing page with its own identity that shows what the app does, then leads into it. Branch: `feat/landing` on top of `feat/guide-coach`. Delivery: ask-on-risk; push/PR are the user's decision. Runner: `npm test`, `npm run lint`, `npm run build`, `npm run e2e`.

## Specs

- S1 "parece hecha con IA por completo, vamos a hacer una landing con identidad y buena forma, que muestre la funcionalidad y utilidad" — landing page whose pictures are the product's own output and show what it does and what it is for.
- S2 "luego si el ingreso al aplicativo" — the landing comes first; from it one click enters the app, or a specific guide.
- S3 "inspirate en https://justsketch.me/" — short promise, product pictures, direct entry without account, closing question. Inspiration only: no copied text, layout or images.
- S4 "menos la seccion final de Mueve la luz y mira qué pasa, creo que está muy basica, o se puede mostrar de otra forma" — the studio section is shown in another, richer way.
- S5 "creo que hacen flata algunas trnasiciones para que se pueda ver mas estetico el funcionamiento del landing" — transitions that show how the product works.

Assumptions (ours): app moves to `/app/` (old shared links are forwarded), landing in Spanish and English, the same colors and type carried into the app, name kept.

## Tasks

| ID | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- |
| T1 Landing, captures script, `/app/` route and deep links, identity in the app, camera target fix, E2E | S1, S2, S3 | inline (one coupled change) | done | see `git log` of this branch |
| T2 Dark studio with a movable lamp, feature strips, drawing transitions | S4, S5 | inline | done | branch `feat/landing-motion` |

## Log

- L1 (2026-12-24, user): "ya tenemos una aplicacion de que forma inicial es funcional, sin embargo, parece hecha con IA por completo, vamos a hacer una landing con identidad y buena forma, que muestre la funcionalidad y utilidad, luego si el ingreso al aplicativo, inspirate en https://justsketch.me/"
- L2 Identity: the red and blue bicolour pencil draughtsmen use, on paper. Centrepiece: one portrait split over the 3x3 grid, each square at a different real step. Type: Familjen Grotesk, and Shantell Sans for handwritten notes, both self-hosted.
- L3 justsketch.me answers 404 to our automated browser; its text and structure were read, its colors and layout were not seen.
- L4 Bug found: the orbit controls are recreated when the default camera changes and lost the scene's target, so guides opened early and the default view were off-centre. Fixed in `CameraRig`.
- L5 Bug found by the E2E runs: once the start menu covered the whole canvas, the browser stopped presenting it while the scene kept rendering, and the queue froze the page. The scene now renders on demand behind the start menu and the image guide.
- L6 Checks: unit 189/189, lint clean, build green (app entry 386 KB gzip, limit 400; landing 404 KB of pictures, 1 KB of script), E2E 27/27 on Chromium, Firefox and WebKit including axe on both landing languages. Not checked: a real phone, the deployed site.
- L7 (2026-12-28, user): "me gusta, menos la seccion final de Mueve la luz y mira qué pasa, creo que está muy basica, o se puede mostrar de otra forma, adicional, creo que hacen flata algunas trnasiciones para que se pueda ver mas estetico el funcionamiento del landing"
- L8 The lamp blends 17 real renders per look (natural, three tones), one every 10 degrees. Hatching was dropped: 1.4 MB of pictures. Do not edit app files while `make-landing.mjs` runs: the dev server reloads the page and the start menu ends up in the pictures.
- L9 Checks: unit 189/189, lint and types clean, build green, E2E 33/33 on Chromium, Firefox and WebKit with 3 workers (with 6, software rendering overran the 30 s limit). Scroll median 16.7 ms per frame. Not checked: a real phone, the deployed site.
