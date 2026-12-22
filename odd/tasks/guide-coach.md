# Sketch Playground 3D — guide as a drawing coach

Objective: the step-by-step guide teaches how to draw on paper instead of only showing stages. Branch: `feat/guide-coach` off `main` (74be136). Delivery: ask-on-risk; push/PR are the user's decision. Runner: `npm test`, `npm run lint`, `npm run build`, `npm run e2e`.

## Specs

- S1 "dale mucha prioridad al modo guia, para que funcione lo mejor posible y realmente guie a los usuarios, haciendoles mas facil dibujar y aprender" — each step of the model and image guides tells what to do in order, how to check it and what usually goes wrong; the reference can be transferred to paper square by square and compared with the learner's own drawing.
- S2 "termina de pulir los detalles que consideres" — details found while walking the guide as a beginner.

Assumptions (ours, not requested literally): paper frame of 20 cm on the long side, locked view by default, difficulty levels, resume stored in this browser only.

## Tasks

| ID | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- |
| T1 Coach card, paper frame, enlarged squares, strokes, comparison, resume, levels, texts es/en | S1, S2 | inline (one coupled behavior) | done | see `git log` of this branch |

## Log

- L1 (2026-12-22, user): "publiqué y probé, me gusta, termina de pulir los detalles que consideres, dale mucha prioridad al modo guia, para que funcione lo mejor posible y realmente guie a los usuarios, haciendoles mas facil dibujar y aprender"
- L2 Found and fixed while checking in the browser: newer Chromium returns a promise from `scrollTo`, which broke the card's effect; face lines showed through the head and appeared one step too early; the horizon line ignored the guide's framing (wrong on phones and in enlarged squares); the panel button covered a grid square; nothing told that a model was still being prepared.
- L3 Checks on the final build: unit 189/189, lint clean, build green (entry 385.99 KB gzip, limit 400), E2E 18/18 (Chromium, Firefox, WebKit) including axe WCAG 2.1 AA. Not checked: a real phone (screen lock, touch), photos taken with a camera, and no real beginner has tried it.
