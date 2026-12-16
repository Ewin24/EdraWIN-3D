# Sketch Playground 3D — v2 + pending non-functional requirements

Objective: v2 features of `Sketch Playground 3D — Documento de requerimientos.md` and the RNF still open after v1. Branch: `feat/v2` off `main` (4bffd9a). Delivery: PR to main, merged by the parent (user authorized for v1; ask again per PR unless told otherwise). Runner: Vitest, `npm run build`, `npm run lint`; Playwright E2E added by U8.

## Specs

- S1 RNF-01 "Bundle inicial ≤ 400 KB gzip; el resto (generadores de caras, paisajes, postprocesado) se carga bajo demanda." (v1 build: 515 KB gzip in one chunk.)
- S2 RNF-03 "Calidad adaptativa: baja resolución de sombras y desactiva AO si los fps caen por debajo de 30."
- S3 RNF-06 "Instalable como PWA y usable sin conexión después de la primera visita."
- S4 RF-34 "Expresiones básicas (sonrisa, enojo, sorpresa) mediante blend shapes." RF-35 "Torso y cuello opcionales para estudiar la cabeza en contexto."
- S5 RF-45 "Nubes volumétricas y construcciones simples (casas, puentes) como volumen." Plus: cap blocky-world instance count (v1 note: ~100k at resolution 256).
- S6 RF-76 "Estilo lápiz/carboncillo (hatching) como shader no fotorrealista." RF-57 "Iluminación por mapa HDRI de una biblioteca libre (CC0)."
- S7 RF-24 "Generador de criaturas simples a partir de esqueletos de primitivas."
- S8 RF-105 "Hoja de referencia: PDF/PNG con 4 a 9 vistas de la misma escena para imprimir."
- S9 RNF-11 "… pruebas E2E del flujo principal." and acceptance "La misma URL abre la misma escena, píxel a píxel, en Chrome, Firefox y Safari (prueba con capturas de Playwright)."
- S10 (user, 2026-12-16) "tambien apenas tengas, ponle favico" — done in v1 PR (6cc2e13).

Out of scope until decided: RF-92 public gallery (open decision "¿Habrá galería pública con cuentas en v2, o todo queda anónimo?"); RNF-04 WebGPU renderer (optional improvement).

## Tasks

| ID | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- |
| T0 Prep: effects module split, creature stubs, uiStore.quality, deps (vite-plugin-pwa, @playwright/test) | all | inline | done | 662cb59, dd0f836 |
| U1 Code-splitting + adaptive quality monitor | S1, S2 | delegated sonnet, parallel | pending | |
| U2 PWA | S3 | delegated sonnet, parallel | pending | |
| U3 Heads v2 | S4 | delegated sonnet, parallel | pending | |
| U4 World v2 | S5 | delegated sonnet, parallel | pending | |
| U5 Hatching + HDRI + quality consumers | S6, S2 | delegated sonnet, parallel | pending | |
| U6 Creatures | S7 | delegated sonnet, parallel | pending | |
| U7 Reference sheet | S8 | delegated sonnet, parallel | pending | |
| U8 E2E + CI job | S9 | delegated sonnet, parallel | pending | |

## Log

- L1 (2026-12-16, user): "pr a main y mezclalo, luego continua, tambien apenas tengas, ponle favico"
- L2 PR #1 (feat/v1 → main) opened, CI build passed on Linux (35 s), deploy skipped (no secrets), merged as 4bffd9a; push run on main succeeded.
