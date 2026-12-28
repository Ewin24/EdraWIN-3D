# Better 3D models to draw

Objective: more believable and more drawable models. Branch: `feat/better-models` on top of `feat/landing-motion`. Delivery: ask-on-risk; push/PR are the user's decision. Runner: `npm test`, `npm run lint`, `npx tsc -b`, `npm run e2e`.

## Specs

- S1 "quiero que inicies una mejora en los modelos 3d que hay para dibujar" — the existing models look clearly better: correct proportions and anatomy, readable big masses, clean silhouettes from every side.

Assumptions (ours), acceptance per model:
- A1 Figure: 7.5 heads, believable limb thickness and rhythm, rib cage/pelvis/waist, calm simple face, hands and feet in proportion. All four poses.
- A2 Head: relaxed expression at rest, round irises, natural brows, hair with volume, no visible gap between jaw and neck, bust with natural shoulders. Expressions still work.
- A3 Hand: fingers taper without ring-like joints; curled fingers touch the palm in point and fist.
- A4 Dog, cat, horse, bird, fish: each recognisable from its silhouette alone; correct leg joints front and back.
- A5 Still life and fruit: smooth recognisable fruit; tables with everyday objects (vase, bowl, bottle, cup, fruit) composed so they overlap.
- A6 Constraints: saved scenes keep working (parameter names, ranges and defaults unchanged, `generateSkeleton` untouched), same sizes and axes, deterministic per seed, main volumes stay `detail: false` so guide steps keep working, build time per model within about 1.5x of today.

## Tasks

| ID | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- |
| T1 Figure and hand (`sculpt/figure.ts`, `sculpt/hand.ts`) | A1, A3, A6 | inline | done | eb25268 |
| T2 Head and bust (`heads/head.ts`) | A2, A6 | inline | done | 61da8a3 |
| T3 Animals (`sculpt/animals.ts`) | A4, A6 | delegated (parallel, disjoint files) | done | 0502532 |
| T4 Still life and fruit (`shapes/*`) | A5, A6 | delegated (parallel, disjoint files) | done | 0a9bf8b |
| T5 Seam check, gallery and landing pictures, full checks | S1 | inline | done | 89011e6, 87a5b0e |

## Log

- L1 (2026-12-28, user): "ahora, quiero que inicies una mejora en los modelos 3d que hay para dibujar"
- L2 Diagnosis from renders: figure limbs too thin and waist pinched; heads frown, square irises, helmet hair, gap at the neck; horse is a dog with a crocodile mouth; pear looks like a rock; tables hold loose solids; hand joints look like rings and pointing fingers float over the palm.
- L3 T3 and T4 done by two parallel workers; diffs stayed in their files. Applied their out-of-surface requests: tinted fruit stems, tighter still life framing, vase seed 7.
- L4 Contour mode found only relief, so it never drew irises, brows or lips. It now also draws a line where the painted tint changes (89011e6).
- L5 Long hair took 2.1 s to build; each mesh block now evaluates only the nearby pieces of a lock: 1.2 s (about 1.3 s before this work).
- L6 The gallery script waited a fixed time and saved an empty picture for the slowest head; it now waits for the model. All 82 pictures reviewed by eye.
- L7 Checks: unit 191/191, tsc, lint and build clean.
- L8 Known limits: hair locks are still chunky, the horse mane is ridged, the dog muzzle is a little tubular, the mouth groove meshes jagged when seen very close.
