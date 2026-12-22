# Sketch Playground 3D — v3: guided drawing, curated gallery, release gaps

Objective: a user starts drawing in a few clicks with a step-by-step guide, picks from a curated gallery, and the remaining gaps from the requirements doc are closed. Branch: `feat/v3` off `main` (1a16277). Delivery: ask-on-risk; push/PR are the user's decision. Runner: `npm test`, `npm run lint`, `npm run build`, `npm run e2e`.

## Specs

- S1 "necesito que en la aplicacion con pocos clic ya se cree la guia de dibujo para que el usuario de forma facil pueda iniciar el dibujo, incluso como paso a pasos" — a start screen offers subjects; one click creates the scene and starts a step-by-step drawing guide (next, back, exit). It can also run on the current scene. Exiting restores the scene's own look; guide steps never flood undo history.
- S2 "haz la galería curada" — hand-picked scenes shipped with the app (no accounts, no server, no moderation), with thumbnails; one click opens the scene with its guide.
- S3 "continúa con lo que falta" — from the list given to the user: RNF-09 cookie-free analytics (Cloudflare Web Analytics, off without a token); RNF-13 LICENSE (MIT) and README; rate limiting for short links.
- S4 "continúa con lo que falta" — automated WCAG 2.1 AA audit of the UI without critical errors; same-URL/same-pixels test on Firefox and WebKit; visual review of v1/v2 subjects.

Out of scope: WebGPU (optional), open public gallery (postponed). Blocked on the user: Cloudflare Workers Builds log, secrets, KV namespace, analytics token.

## Tasks

| ID | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- |
| T1 Subjects, guide, start screen, curated gallery | S1, S2 | inline (one coupled behavior) | done | 601ebbb |
| T2 Worker rate limit, analytics hook, README, LICENSE | S3 | delegated sonnet, parallel with T1 | done | cf9d7b8, ab63c2b |
| T3 Accessibility audit, cross-browser E2E, visual review and its fixes | S4 | inline | done | 11a7dbc, a40891f, 92bcb84 |

## Log

- L1 (2026-12-22, user): "haz la galería curada y continúa con lo que falta, sin embargo necesito que en la aplicacion con pocos clic ya se cree la guia de dibujo para que el usuario de forma facil pueda iniciar el dibujo, incluso como paso a pasos, avanza y crealo"
- L2 Visual review found and fixed: heads did not read as faces (new section profile), open vases looked cut (inner wall), landscape views blocked by trees or slopes (`suggestComposition`, RED/GREEN test), terrain lost its colors after leaving a gray mode, water/clouds/sky ignored drawing modes, contours turned grazing planes black (edges now use inverse depth).
- L3 Consequence: scenes saved before v3 with heads or vases keep their parameters but look different. No public deployment existed.
- L4 Checks: unit 171/171, lint clean, build green (entry 374.53 KB gzip, limit 400), E2E 5/5 on Chromium, 5/5 Firefox, 5/5 WebKit, axe WCAG 2.1 AA without violations on start screen, panel and guide, `wrangler deploy --dry-run` ok. The pixel test compares each browser with itself, not across browsers.
- L5 Not checked: fps on real laptop/phone, rate limiter and analytics on Cloudflare. Still blocked on the user: Workers Builds log or Actions secrets, KV namespace, analytics token.
