# Polish the models and the step-by-step guide

Objective: every guide step shows what its text asks for, and the weakest models improve. Branch: `feat/models-guide-polish` on top of `fix/guide-zoom-nav`. Delivery: ask-on-risk; push/PR are the user's decision. Runner: `npm test`, `npm run lint`, `npx tsc -b`, `npm run e2e`.

## Specs

- S1 "sigue perfeccionando los modelo sy el paso a paso"

Assumptions (ours), from captures of every step of eight scenes:
- A1 Frame step: shows the straight-line envelope and the four limits its text asks for, and tells the height/width ratio.
- A2 Build step: vases, fruit and tables show their axis and ellipses, drawn as if made of glass.
- A3 Shadow and values steps keep the contour, so the lit side does not vanish. Landscapes stay as they are.
- A4 Skeleton step: the final outline is pale, the skeleton leads. Volumes step: each volume has its own outline.
- A5 Animals fill more of the paper.
- A6 Animals: mane as hair, dog muzzle less tubular, joints less beaded, cat face calmer, simpler volumes for the guide.
- A7 Hair: softer locks, less rope-like.
- A8 Saved scenes and links keep working; texts in Spanish and English.

## Tasks

| ID | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- |
| T1 Guide steps (`guide/*`, `render-modes/effects.tsx`) | A1-A5, A8 | inline | done | 19d123e |
| T2 Animals (`sculpt/animals.ts`) | A6, A8 | delegated (parallel, disjoint files) | done | 7cb6fc0 |
| T3 Hair (`heads/head.ts`) | A7, A8 | inline | done | fea91a8 |
| T4 Seam check, pictures, full checks | S1 | inline | done | ade9dca |

## Log

- L1 (2026-12-28, user): "sigue perfeccionando los modelo sy el paso a paso"
- Found on the way: with a contour on, post effects handed the tone material linear, untonemapped light, so shadow and values came out too dark. The material now classifies tones as displayed, with or without contour.
- The fish guide now opens in profile.
- Checks: unit 193/193 (a run in parallel with E2E had 6 failures under load; alone all pass), E2E 36/36 on three browsers, types and lint clean. Review assess: medium, under_budget, none due.
- Known limits: cat eye and mouth edges slightly ragged very close; tiny dark dot at the crown of short hair; hind paws still rounded.
