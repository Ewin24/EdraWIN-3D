# Sketch Playground 3D — v1

Objective: Minecraft-style random worlds first, then the v1 features of `Sketch Playground 3D — Documento de requerimientos.md` (source of truth; read the RF there). Branch: `feat/v1` off `main`. Delivery: ask-on-risk. Runner: Vitest (`npm test`), `npm run build`, `npm run lint`.

## Specs

- S1 (user) "avanza en la generacion de paisajes de forma aleatoria, como lo haria minecraft, por ejemplo". Interpreted as: one-click random world from a seed with biomes (ocean, beach, plains, forest, desert, savanna, taiga/snow, mountains) chosen from temperature/moisture noise, continental/erosion height shaping, sea level water, trees/rocks/cacti scattered by biome, slope and height rules, optional blocky (voxel) look. Covers RF-42 "Agua con nivel ajustable, árboles y rocas distribuidos por reglas (pendiente y altura).", RF-43 "Niebla atmosférica con densidad y color, para practicar perspectiva aérea.", RF-44 "Composición guiada: el generador propone primer plano, plano medio y fondo.", RF-06 "Fondo configurable: color plano, degradado o cielo procedural."
- S2 Heads: RF-30 "Cabeza base paramétrica con controles de proporción: ancho de cráneo, mandíbula, pómulos, nariz, ojos, labios, orejas.", RF-31 "Botón “Cara aleatoria” que varía los parámetros dentro de rangos anatómicos plausibles.", RF-32 "Vista en planos (low-poly facetado) para estudiar los grandes planos de la cabeza.", RF-33 "Superposición de guías de construcción tipo Loomis: esfera craneal, línea media, línea de cejas, base de nariz."
- S3 Lighting: RF-54 "Tipos adicionales: puntual, foco (con ángulo y penumbra) y luz de contra (rim).", RF-55 "Presets de iluminación: Rembrandt, mariposa, dividida, contraluz, mediodía, atardecer, nublado.", RF-56 "Ciclo día/noche para paisajes con posición solar según hora."
- S4 Render: RF-73 "Malla (wireframe) y líneas de construcción (ejes, elipses de sección en cilindros y esferas).", RF-74 "Separación visual de sombra propia, sombra proyectada, luz reflejada y brillo, con colores falsos.", RF-75 "Oclusión ambiental (AO) activable."
- S5 Camera + aids: RF-62 "Planos de recorte (near/far) y plano de corte para ver secciones.", RF-63 "Guardar hasta 10 cámaras con nombre y alternar entre ellas.", RF-64 "Encuadre con proporciones de papel: A4, A5, carta, cuadrado, 16:9, con márgenes.", RF-81 "Línea de horizonte y puntos de fuga visibles según la cámara.", RF-82 "Modo espejo (voltear horizontal) para detectar errores.", RF-83 "Cuentagotas de valor: muestra el valor tonal (0–100 %) de cualquier punto."
- S6 Objects: RF-05 "Lista de objetos de la escena (outliner) para ocultar, bloquear, duplicar y borrar.", RF-12 "Formas compuestas predefinidas: bodegón de primitivas, maniquí articulado simple, mano de bloques, jarrón por revolución.", RF-13 "Operaciones simples: cortes por plano y unión de formas (CSG) para estudiar intersecciones.", RF-22 "Formas orgánicas por deformación con ruido (rocas, gotas, frutas) con control de intensidad y detalle.", RF-23 "Generador de objetos por revolución (jarrones, botellas) a partir de un perfil aleatorio o dibujado."
- S7 Practice + sharing: RF-90 "Temporizador configurable (30 s a 20 min) con cambio automático de sujeto, ángulo o luz.", RF-91 "Retos diarios: misma semilla para todos los usuarios cada día.", RF-103 "Enlace corto de escena guardado en servidor (Worker + KV) cuando el estado no cabe en la URL.", RF-104 "Exportar e importar escena como archivo JSON y el modelo como glTF/GLB."
- S8 (user) "deja creada la rama principal para que quede el despliegue automatico en github".

Assumptions: RF-13 uses three clipping planes (plane cuts) and overlapping solids (union) instead of `three-bvh-csg`, whose peer `three-mesh-bvh>=0.9.11` conflicts with drei's 0.8.3. Head is procedural (deformed sphere), no third-party CC0 mesh (open decision in the doc).

## Tasks

| ID | Specs | Route | Status | Commit |
| --- | --- | --- | --- | --- |
| T0 main branch + CI deploy workflow | S8 | inline | done | bdbf90c |
| T1 Scene contract v1 fields + normalizeScene + mount stubs | all | inline | done | 8b2c09a |
| W1 Minecraft-style world + environment (fog, sky, water) | S1 | delegated sonnet, parallel | done (9 tests) | 9bee7b6 |
| W2 Heads | S2 | delegated sonnet, parallel | done (7 tests) | 97e2a58 |
| W3 Lighting v1 | S3 | delegated sonnet, parallel | done (14 tests; day-cycle undo fixed inline) | 922b5e1 |
| W4 Render v1 | S4 | delegated sonnet, parallel | done (7 tests) | 6c5c306 |
| W5 Camera + aids v1 | S5 | delegated sonnet, parallel | done (13 tests) | e6db3e5 |
| W6 Objects v1 | S6 | delegated sonnet, parallel | done (9 tests) | 237b6d5 |
| W7 Practice + sharing | S7 | delegated sonnet, parallel | done (21 tests; verifier: no blocker, KV-failure fix) | 3b12a04, 6307241 |

## Log

- L1 (2026-12-16, user): "ya funciona, deja creada la rama principal para que quede el despliegue automatico en github, luego avanza en la generacion de paisajes de forma aleatoria, como lo haria minecraft, por ejemplo y continua con el desarrollo de las demas caracteristicas"
- L2 main created from feat/mvp and set as GitHub default branch. `.github/workflows/ci.yml`: lint/test/build on PR and push; deploy with `wrangler deploy` on push to main, skipped with a warning while secrets CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID are missing (none set yet).
- L3 Parallel writers own disjoint surfaces; shared files (scene.ts, Panel, Viewport, Objects dispatch, App, i18n glob) were prepared inline in T1. Per-module locales live in `<module>/locales/{es,en}.json`.
- L4 All W1–W7 committed. Full suite 112/112, lint clean, build green. Independent verifier on the Worker API (security item 2): no blockers; uncaught KV errors now map to 503 JSON + nosniff (6307241). Day cycle no longer floods undo history.
- L5 Open: nothing seen in a browser yet (all WebGL work); bundle 515 KB gzip > RNF-01 400 KB (needs code-splitting: postprocessing, heads, world, shapes, practice); blocky worlds can reach ~100k instances at res 256; CI never ran (push that created main triggered no run); Cloudflare secrets and KV namespace not created.
