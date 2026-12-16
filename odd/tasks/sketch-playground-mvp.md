# Sketch Playground 3D — MVP

Objective: build the MVP phase of `Sketch Playground 3D — Documento de requerimientos.md` (source of truth; read the relevant RF/RNF there). Branch: `feat/mvp`. Delivery: ask-on-risk. Test runner: Vitest (`npm test`), build `npm run build`.

## Specs

Each S# quotes the MVP requirement verbatim from the requirements document.

- S1 RF-01 "Lienzo 3D a pantalla completa con controles de órbita, zoom y paneo (ratón, trackpad y táctil)."
- S2 RF-02 "Plano de suelo que recibe sombras, con color y rugosidad ajustables y opción de ocultarlo."
- S3 RF-03 "Selección de objetos con clic y gizmo para mover, rotar y escalar."
- S4 RF-04 "Deshacer y rehacer (Ctrl+Z / Ctrl+Shift+Z) con historial de al menos 50 pasos."
- S5 RF-10 "Primitivas: esfera, cubo, cilindro, cono, toroide, pirámide, prisma, cápsula, plano y semíesfera."
- S6 RF-11 "Parámetros por forma (radio, altura, segmentos, biselado) editables en el panel."
- S7 RF-20 "Botón “Aleatorio” que crea una composición de 3 a 7 primitivas apiladas o agrupadas, sin interpenetraciones raras."
- S8 RF-21 "Toda generación usa una semilla numérica visible y editable; misma semilla = misma escena."
- S9 RF-40 "Terreno por mapa de altura con ruido fractal (simplex/FBM): altura, escala, octavas y erosión simple."
- S10 RF-41 "Presets: montañas, colinas, cañón, isla, dunas."
- S11 RF-50 "Luz principal direccional controlada por azimut (0–360°), elevación (−90 a 90°), intensidad y color/temperatura (K)."
- S12 RF-51 "Manipulador visual de la luz: arrastrar un punto sobre una esfera o “tocar” el objeto para colocar el reflejo."
- S13 RF-52 "Luz ambiental y de relleno con intensidad independiente."
- S14 RF-53 "Sombras activables con dureza/suavidad y resolución ajustables."
- S15 RF-60 "Cámara en perspectiva con distancia focal ajustable (14–200 mm) y cámara ortográfica."
- S16 RF-61 "Vistas rápidas: frontal, lateral, superior, tres cuartos, contrapicado y picado."
- S17 RF-70 "Sombreado realista (PBR) y sombreado plano en escala de grises."
- S18 RF-71 "Valores tonales posterizados de 2 a 7 niveles (notan cuando son 2 o 3)."
- S19 RF-72 "Contornos y líneas de silueta con grosor ajustable."
- S20 RF-80 "Cuadrícula superpuesta (3×3, 4×4, personalizada) para transferir proporciones."
- S21 RF-100 "Exportar la vista actual a PNG en alta resolución (hasta 4096 px), con o sin cuadrícula."
- S22 RF-101 "Codificar la escena completa en la URL (estado comprimido) para compartirla sin servidor."
- S23 RF-102 "Guardar escenas en el navegador (IndexedDB) con miniatura."
- S24 RNF-08 "Español e inglés desde el MVP, textos en archivos de traducción (i18n)."
- S25 RNF-10 "Generadores con PRNG con semilla propio (no `Math.random`), versionados para que una URL vieja siga dando la misma escena."
- S26 RNF-02 "Generar un paisaje de 256×256 vértices en < 500 ms, en un Web Worker para no congelar la interfaz."
- S27 Deploy config: `wrangler.jsonc` as in the document (Workers Static Assets, SPA fallback). Worker API (`/api/*`, KV) is v1 (RF-103) — out of MVP; only a minimal Worker stub that returns 404 for `/api/*`.

Assumptions (not user-stated): native HTML controls with ARIA labels and plain CSS instead of Radix + Tailwind (fewer deps, still accessible); WebGLRenderer only; PWA deferred.

## Tasks

| ID | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- |
| T1 Scaffold + Scene types + store with undo | S4, S8, S24, S27 | delegated (sonnet, user request) | done (test/build/lint green) | b30663e |
| T2 Generators: PRNG, primitives, composition, terrain + worker + tests | S5, S6, S7, S8, S9, S10, S25, S26 | delegated (sonnet), parallel with T3 | done (23 tests green; worker untested in node) | ba9f094 |
| T3 IO: URL codec, IndexedDB, PNG export + tests | S21, S22, S23 | delegated (sonnet), parallel with T2 | done (9 tests green; exportPng untested, needs WebGL) | df252ff |
| T4 Viewport, lighting, camera, panel UI integration | S1–S3, S6, S11–S16, S20 | delegated (sonnet) | done (51 tests, build green; viewport not seen in browser) | a8d0a16 |
| T5 Render modes (PBR, flat grey, values/notan, outlines) | S17–S19 | delegated (sonnet), parallel with T4 | done (5 tests green; shaders not seen in browser; edges depth-only) | 8636fcc |

## Log

- L1 (2026-12-16, user): "el requerimiento de lo que debemos construir está en @"Sketch Playground 3D — Documento de requerimientos.md" . recuerda orquestar con gentle y utilizar subagentes de menor costo para aplicar cambios"
- L2 Decision: scope = MVP first (roadmap order); R3F stack as recommended. Writers delegated to Sonnet per user request.
- L3 T1 done: @cloudflare/vite-plugin v2 requires cloudflare.config.ts and broke the build; dropped, plain Vite with outDir dist/client. zundo equality on `scene` keeps select() out of history. T2+T3 launched in parallel.
- L4 T2–T5 done and committed. Full suite 51/51, build green. Pending: manual browser check of WebGL (gizmos, shadows VSM, light pad, posterize, edge threshold, PNG export, terrain worker); bundle ~1.2 MB vs RNF-01 400 KB gzip target not measured; decodeScene validates only top-level shape. Next: browser smoke test, then v1.
