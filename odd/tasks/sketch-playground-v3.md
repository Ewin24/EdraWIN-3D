# Sketch Playground 3D — v3: guided drawing, curated gallery, release gaps

Objective: a user starts drawing in a few clicks with a step-by-step guide, picks from a curated gallery, and the remaining gaps from the requirements doc are closed. Branch: `feat/v3` off `main` (1a16277). Delivery: ask-on-risk; push/PR are the user's decision. Runner: `npm test`, `npm run lint`, `npm run build`, `npm run e2e`.

## Specs

- S1 "necesito que en la aplicacion con pocos clic ya se cree la guia de dibujo para que el usuario de forma facil pueda iniciar el dibujo, incluso como paso a pasos" — a start screen offers subjects; one click creates the scene and starts a step-by-step drawing guide (next, back, exit). It can also run on the current scene. Exiting restores the scene's own look; guide steps never flood undo history.
- S2 "haz la galería curada" — hand-picked scenes shipped with the app (no accounts, no server, no moderation), with thumbnails; one click opens the scene with its guide.
- S3 "continúa con lo que falta" — from the list given to the user: RNF-09 cookie-free analytics (Cloudflare Web Analytics, off without a token); RNF-13 LICENSE (MIT) and README; rate limiting for short links.
- S4 "continúa con lo que falta" — automated WCAG 2.1 AA audit of the UI without critical errors; same-URL/same-pixels test on Firefox and WebKit; visual review of v1/v2 subjects.
- S5 "si uno se sale, no queda disponible el menú inicial de guia por si se quiere seleccionar otro" — leaving or finishing a guide returns to the start menu, and a guide button is always visible, also with the panel closed.
- S6 "agrega un modo que permita cargar imagenes de lo que sea y que el sistema analice y haga la serie de pasos para lograr pintar paisajes, personas, cosas" — load any image (file picker, drop or paste); it is analysed in the browser, never uploaded; steps go from placing it to painting it with color.
- S7 "los animles, manos, maniquies, etc aun no se ven bien, mejoralos, lo mismo las caras, que tengan mas profundidad y sentido" — animals, hands, figures and heads read as such, with continuous anatomical forms.
- S8 "sin embargo aun falta, quiero que las perfecciones, lo mismo el sistema de pasos" — steps are specific to each subject and build up from simple forms.

Out of scope: WebGPU (optional), open public gallery (postponed). Blocked on the user: Cloudflare Workers Builds log, secrets, KV namespace, analytics token.

## Tasks

| ID | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- |
| T1 Subjects, guide, start screen, curated gallery | S1, S2 | inline (one coupled behavior) | done | 601ebbb |
| T2 Worker rate limit, analytics hook, README, LICENSE | S3 | delegated sonnet, parallel with T1 | done | cf9d7b8, ab63c2b |
| T3 Accessibility audit, cross-browser E2E, visual review and its fixes | S4 | inline | done | 11a7dbc, a40891f, 92bcb84 |
| T4 Photo mode (src/photo) | S6 | delegated sonnet, parallel with T5 | done | 17c25ef |
| T5 Organic sculpt engine; animals, hand, figure, head | S7 | inline (needs visual iteration) | done | 025f076 |
| T6 Per-subject steps, menu always available, integration, E2E | S5, S8 | inline, after T4 and T5 | done | 025f076, df534c8 |

## Log

- L1 (2026-12-22, user): "haz la galería curada y continúa con lo que falta, sin embargo necesito que en la aplicacion con pocos clic ya se cree la guia de dibujo para que el usuario de forma facil pueda iniciar el dibujo, incluso como paso a pasos, avanza y crealo"
- L2 Visual review found and fixed: heads did not read as faces (new section profile), open vases looked cut (inner wall), landscape views blocked by trees or slopes (`suggestComposition`, RED/GREEN test), terrain lost its colors after leaving a gray mode, water/clouds/sky ignored drawing modes, contours turned grazing planes black (edges now use inverse depth).
- L3 Consequence: scenes saved before v3 with heads or vases keep their parameters but look different. No public deployment existed.
- L4 Checks: unit 171/171, lint clean, build green (entry 374.53 KB gzip, limit 400), E2E 5/5 on Chromium, 5/5 Firefox, 5/5 WebKit, axe WCAG 2.1 AA without violations on start screen, panel and guide, `wrangler deploy --dry-run` ok. The pixel test compares each browser with itself, not across browsers.
- L5 Not checked: fps on real laptop/phone, rate limiter and analytics on Cloudflare. Still blocked on the user: Workers Builds log or Actions secrets, KV namespace, analytics token.
- L6 (2026-12-22, user): "me gustó mucho, justo te iba a decir lo de las caras, sin embargo aun falta, quiero que las perfecciones, lo mismo el sistema de pasos, adicional, si uno se sale, no queda disponible el menú inicial de guia por si se quiere seleccionar otro. tambien agrega un modo que permita cargar imagenes de lo que sea y que el sistema analice y haga la serie de pasos para lograr pintar paisajes, personas, cosas. los animles, manos, maniquies, etc aun no se ven bien, mejoralos, lo mismo las caras, que tengan mas profundidad y sentido"
- L7 Native review of 1a16277..3a48e44-era candidate was offered and not answered; the candidate changes with T4-T6, so it is offered again at the end.
- L8 T4-T6 done. Bodies are signed distance fields meshed with surface nets in a worker (`src/generators/sculpt`); the same volumes and bones give the teaching stages. `PRESETS.mannequin` and `hand` (was `blockHand`) are now one posed object. Bird and fish left the generated skeletons.
- L9 Found by the browser checks: the renderer crashed when a head arrived after the first frame (morph influences now set in a layout effect); images failed in WebKit without OffscreenCanvas (canvas work moved to the main thread, analysis stays in the worker).
- L10 Checks: unit 183/183, lint clean, build green (entry 380.11 KB gzip, limit 400). E2E: guide and a11y specs 12/12 on Chromium, Firefox and WebKit on the final build; determinism and happy-path passed on the three browsers on the build before the WebKit image fix, which only touched src/photo. Image analysis took about 4-6 s on this machine.
- L11 Not checked: photos of people or taken with a camera (only Windows wallpapers and app renders), fps on real devices. Known limits: invented creatures stay simple, the image-type guess can be wrong (it can be changed in the card).
