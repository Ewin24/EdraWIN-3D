# Sketch Playground 3D — Documento de requerimientos

Dec 16, 2026 · @Baguer

Sketch Playground 3D es una web gratuita y abierta donde cualquier persona genera, ilumina y gira modelos 3D (formas base, figuras, caras y paisajes) para usarlos como referencia al dibujar en su cuaderno. Corre casi por completo en el navegador y se publica en la capa gratuita de Cloudflare.

## Visión y objetivo

**Problema.** Quien aprende a dibujar necesita referencias con luz y volumen controlados: una esfera con luz rasante, una cabeza a tres cuartos con luz de Rembrandt, un paisaje con niebla atmosférica. Las fotos no se pueden girar ni reiluminar, y las herramientas 3D profesionales son pesadas y difíciles para principiantes.

**Solución.** Un “patio de juegos” 3D que abre en segundos, sin cuenta ni instalación. El usuario elige o genera un sujeto, mueve la luz, cambia de plano y simplifica la imagen (valores tonales, notan, líneas de construcción) hasta tener lo que quiere dibujar.

**Objetivos medibles del producto**

- Primera escena visible en menos de 3 s en una conexión 4G y un portátil de gama media.
- Cualquier escena se puede reproducir exactamente a partir de una URL con su semilla.
- 60 fps en escritorio y al menos 30 fps en móvil con la escena por defecto.
- Costo de operación de 0 USD/mes con la capa gratuita de Cloudflare.

**Fuera de alcance (v1).** Modelado libre tipo Blender, animación de personajes, cuentas de usuario obligatorias, IA generativa en servidor y venta de contenido.

## Usuarios y casos de uso

El usuario principal es una persona que dibuja a mano y quiere practicar volumen, luz y perspectiva con referencias controlables.

| Perfil | Necesidad | Caso de uso típico |
| --- | --- | --- |
| Principiante autodidacta | Entender cómo cae la luz sobre formas simples | Pone una esfera, un cubo y un cilindro, mueve la luz y copia las sombras propias y proyectadas |
| Estudiante de arte o ilustración | Practicar cabezas y rostros en distintos ángulos | Genera una cara aleatoria, la gira a tres cuartos y activa la vista en planos (Asaoka/Loomis) |
| Ilustrador o concept artist | Bocetos rápidos de ambiente | Genera un paisaje con semilla, ajusta hora del día y niebla, y lo exporta como PNG en escala de grises |
| Docente | Ejercicios repetibles para toda la clase | Comparte una URL con la escena exacta y un temporizador de 5 minutos por pose |
| Practicante de “gesture” | Sesiones cronometradas | Activa el modo sesión: cada 60 s aparece una forma o ángulo nuevo |

**Flujo principal (happy path)**

1. Entra a la web y ve una escena por defecto ya iluminada.
2. Elige un generador (forma base, composición, cara o paisaje) o pulsa “Aleatorio”.
3. Ajusta la luz, la cámara y el modo de render en el panel lateral.
4. Congela la vista y dibuja; opcionalmente activa la cuadrícula o el temporizador.
5. Guarda la escena como URL o exporta la imagen.

## Requerimientos funcionales

La app tiene 11 módulos. Cada requerimiento lleva un ID y la fase en que entra: MVP, v1 o v2 (ver Roadmap).

### 1. Escena y visor (viewport)

- **RF-01 (MVP)** Lienzo 3D a pantalla completa con controles de órbita, zoom y paneo (ratón, trackpad y táctil).
- **RF-02 (MVP)** Plano de suelo que recibe sombras, con color y rugosidad ajustables y opción de ocultarlo.
- **RF-03 (MVP)** Selección de objetos con clic y gizmo para mover, rotar y escalar.
- **RF-04 (MVP)** Deshacer y rehacer (Ctrl+Z / Ctrl+Shift+Z) con historial de al menos 50 pasos.
- **RF-05 (v1)** Lista de objetos de la escena (outliner) para ocultar, bloquear, duplicar y borrar.
- **RF-06 (v1)** Fondo configurable: color plano, degradado o cielo procedural.

### 2. Biblioteca de formas base

- **RF-10 (MVP)** Primitivas: esfera, cubo, cilindro, cono, toroide, pirámide, prisma, cápsula, plano y semíesfera.
- **RF-11 (MVP)** Parámetros por forma (radio, altura, segmentos, biselado) editables en el panel.
- **RF-12 (v1)** Formas compuestas predefinidas: bodegón de primitivas, maniquí articulado simple, mano de bloques, jarrón por revolución.
- **RF-13 (v1)** Operaciones simples: cortes por plano y unión de formas (CSG) para estudiar intersecciones.

### 3. Generadores procedurales de figuras

- **RF-20 (MVP)** Botón “Aleatorio” que crea una composición de 3 a 7 primitivas apiladas o agrupadas, sin interpenetraciones raras.
- **RF-21 (MVP)** Toda generación usa una semilla numérica visible y editable; misma semilla = misma escena.
- **RF-22 (v1)** Formas orgánicas por deformación con ruido (rocas, gotas, frutas) con control de intensidad y detalle.
- **RF-23 (v1)** Generador de objetos por revolución (jarrones, botellas) a partir de un perfil aleatorio o dibujado.
- **RF-24 (v2)** Generador de criaturas simples a partir de esqueletos de primitivas.

### 4. Generador de caras y cabezas

- **RF-30 (v1)** Cabeza base paramétrica con controles de proporción: ancho de cráneo, mandíbula, pómulos, nariz, ojos, labios, orejas.
- **RF-31 (v1)** Botón “Cara aleatoria” que varía los parámetros dentro de rangos anatómicos plausibles.
- **RF-32 (v1)** Vista en planos (low-poly facetado) para estudiar los grandes planos de la cabeza.
- **RF-33 (v1)** Superposición de guías de construcción tipo Loomis: esfera craneal, línea media, línea de cejas, base de nariz.
- **RF-34 (v2)** Expresiones básicas (sonrisa, enojo, sorpresa) mediante blend shapes.
- **RF-35 (v2)** Torso y cuello opcionales para estudiar la cabeza en contexto.

### 5. Generador de paisajes

- **RF-40 (MVP)** Terreno por mapa de altura con ruido fractal (simplex/FBM): altura, escala, octavas y erosión simple.
- **RF-41 (MVP)** Presets: montañas, colinas, cañón, isla, dunas.
- **RF-42 (v1)** Agua con nivel ajustable, árboles y rocas distribuidos por reglas (pendiente y altura).
- **RF-43 (v1)** Niebla atmosférica con densidad y color, para practicar perspectiva aérea.
- **RF-44 (v1)** Composición guiada: el generador propone primer plano, plano medio y fondo.
- **RF-45 (v2)** Nubes volumétricas y construcciones simples (casas, puentes) como volumen.

### 6. Iluminación

- **RF-50 (MVP)** Luz principal direccional controlada por azimut (0–360°), elevación (−90 a 90°), intensidad y color/temperatura (K).
- **RF-51 (MVP)** Manipulador visual de la luz: arrastrar un punto sobre una esfera o “tocar” el objeto para colocar el reflejo.
- **RF-52 (MVP)** Luz ambiental y de relleno con intensidad independiente.
- **RF-53 (MVP)** Sombras activables con dureza/suavidad y resolución ajustables.
- **RF-54 (v1)** Tipos adicionales: puntual, foco (con ángulo y penumbra) y luz de contra (rim).
- **RF-55 (v1)** Presets de iluminación: Rembrandt, mariposa, dividida, contraluz, mediodía, atardecer, nublado.
- **RF-56 (v1)** Ciclo día/noche para paisajes con posición solar según hora.
- **RF-57 (v2)** Iluminación por mapa HDRI de una biblioteca libre (CC0).

### 7. Cámara y planos

- **RF-60 (MVP)** Cámara en perspectiva con distancia focal ajustable (14–200 mm) y cámara ortográfica.
- **RF-61 (MVP)** Vistas rápidas: frontal, lateral, superior, tres cuartos, contrapicado y picado.
- **RF-62 (v1)** Planos de recorte (near/far) y plano de corte para ver secciones.
- **RF-63 (v1)** Guardar hasta 10 cámaras con nombre y alternar entre ellas.
- **RF-64 (v1)** Encuadre con proporciones de papel: A4, A5, carta, cuadrado, 16:9, con márgenes.

### 8. Modos de render para bocetar

- **RF-70 (MVP)** Sombreado realista (PBR) y sombreado plano en escala de grises.
- **RF-71 (MVP)** Valores tonales posterizados de 2 a 7 niveles (notan cuando son 2 o 3).
- **RF-72 (MVP)** Contornos y líneas de silueta con grosor ajustable.
- **RF-73 (v1)** Malla (wireframe) y líneas de construcción (ejes, elipses de sección en cilindros y esferas).
- **RF-74 (v1)** Separación visual de sombra propia, sombra proyectada, luz reflejada y brillo, con colores falsos.
- **RF-75 (v1)** Oclusión ambiental (AO) activable.
- **RF-76 (v2)** Estilo lápiz/carboncillo (hatching) como shader no fotorrealista.

### 9. Ayudas de dibujo

- **RF-80 (MVP)** Cuadrícula superpuesta (3×3, 4×4, personalizada) para transferir proporciones.
- **RF-81 (v1)** Línea de horizonte y puntos de fuga visibles según la cámara.
- **RF-82 (v1)** Modo espejo (voltear horizontal) para detectar errores.
- **RF-83 (v1)** Cuentagotas de valor: muestra el valor tonal (0–100 %) de cualquier punto.

### 10. Sesiones de práctica

- **RF-90 (v1)** Temporizador configurable (30 s a 20 min) con cambio automático de sujeto, ángulo o luz.
- **RF-91 (v1)** Retos diarios: misma semilla para todos los usuarios cada día.
- **RF-92 (v2)** Galería pública opcional de escenas compartidas, sin fotos de dibujos en la primera versión.

### 11. Guardar, exportar y compartir

- **RF-100 (MVP)** Exportar la vista actual a PNG en alta resolución (hasta 4096 px), con o sin cuadrícula.
- **RF-101 (MVP)** Codificar la escena completa en la URL (estado comprimido) para compartirla sin servidor.
- **RF-102 (MVP)** Guardar escenas en el navegador (IndexedDB) con miniatura.
- **RF-103 (v1)** Enlace corto de escena guardado en servidor (Worker + KV) cuando el estado no cabe en la URL.
- **RF-104 (v1)** Exportar e importar escena como archivo JSON y el modelo como glTF/GLB.
- **RF-105 (v2)** Hoja de referencia: PDF/PNG con 4 a 9 vistas de la misma escena para imprimir.

## Requerimientos no funcionales

| ID | Categoría | Requerimiento |
| --- | --- | --- |
| RNF-01 | Rendimiento | Bundle inicial ≤ 400 KB gzip; el resto (generadores de caras, paisajes, postprocesado) se carga bajo demanda. |
| RNF-02 | Rendimiento | Generar un paisaje de 256×256 vértices en < 500 ms, en un Web Worker para no congelar la interfaz. |
| RNF-03 | Rendimiento | Calidad adaptativa: baja resolución de sombras y desactiva AO si los fps caen por debajo de 30. |
| RNF-04 | Compatibilidad | Últimas 2 versiones de Chrome, Edge, Firefox y Safari (escritorio y móvil). WebGPU cuando exista; WebGL 2 como respaldo. |
| RNF-05 | Responsive | Escritorio: panel lateral. Móvil y tableta: panel inferior deslizable y gestos táctiles. |
| RNF-06 | Offline | Instalable como PWA y usable sin conexión después de la primera visita. |
| RNF-07 | Accesibilidad | WCAG 2.1 AA en el panel: navegación con teclado, etiquetas ARIA, contraste, atajos documentados. |
| RNF-08 | Idiomas | Español e inglés desde el MVP, textos en archivos de traducción (i18n). |
| RNF-09 | Privacidad | Sin cuentas en MVP; analítica sin cookies (Cloudflare Web Analytics); nada personal en las URLs. |
| RNF-10 | Determinismo | Generadores con PRNG con semilla propio (no `Math.random`), versionados para que una URL vieja siga dando la misma escena. |
| RNF-11 | Calidad de código | TypeScript estricto, lint y formato automáticos, pruebas unitarias de generadores y pruebas E2E del flujo principal. |
| RNF-12 | Costo | Operar en 0 USD/mes; todo lo pesado ocurre en el navegador del usuario. |
| RNF-13 | Licencias | Código abierto (MIT sugerido) y solo recursos CC0 o propios (texturas, HDRI, fuentes). |

## Stack tecnológico sugerido

El stack recomendado es una SPA en React + TypeScript con Three.js vía React Three Fiber, compilada con Vite y servida como archivos estáticos desde Cloudflare Workers. No necesita servidor para funcionar; un Worker pequeño solo atiende enlaces cortos.

| Capa | Tecnología | Por qué |
| --- | --- | --- |
| Lenguaje | TypeScript (modo estricto) | Los parámetros de generadores y escenas son muchos; los tipos evitan errores. |
| Build | [Vite](https://vite.dev) + `@cloudflare/vite-plugin` | Arranque rápido, división de código por módulo, despliegue directo a Workers. |
| UI | React 19 | Ecosistema maduro y requisito de React Three Fiber v9. |
| Motor 3D | [Three.js](https://threejs.org) | Estándar de facto para 3D en la web; sombras, PBR, postprocesado. |
| Puente 3D-React | [React Three Fiber v9](https://r3f.docs.pmnd.rs) + `@react-three/drei` | Escena declarativa; drei trae OrbitControls, gizmos, sombras de contacto, entornos. |
| Renderer | WebGLRenderer en MVP; WebGPURenderer + TSL como mejora | WebGL 2 funciona en todos lados; la migración a WebGPU se hace después sin reescribir la escena. |
| Postprocesado | `@react-three/postprocessing` + shaders propios | Contornos, posterizado de valores, AO, falso color de sombras. |
| Estado | [Zustand](https://zustand.docs.pmnd.rs) + middleware de historial (zundo) | Estado global simple, serializable y con deshacer/rehacer. |
| Panel de controles | Componentes propios con Radix UI + Tailwind CSS; Leva solo para depurar | Panel accesible y con estilo propio; Leva acelera el prototipo. |
| Procedural | `simplex-noise`, PRNG mulberry32/sfc32 con semilla, `three-bvh-csg` | Ruido para terrenos y formas orgánicas, determinismo, uniones y cortes. |
| Concurrencia | Web Workers + Comlink | Terrenos y caras se generan fuera del hilo principal. |
| Persistencia local | IndexedDB (`idb-keyval`) | Escenas guardadas y miniaturas sin servidor. |
| URL compartible | `lz-string` o CBOR + base64url | Comprime el estado de la escena dentro del enlace. |
| PWA | `vite-plugin-pwa` (Workbox) | Instalable y offline. |
| i18n | `i18next` + `react-i18next` | Español e inglés. |
| API (opcional) | Cloudflare Worker con [Hono](https://hono.dev) | Endpoints de enlaces cortos y reto diario, en el mismo proyecto. |
| Datos en el borde | Workers KV (enlaces cortos); D1 solo si llega la galería (v2) | Ambos tienen capa gratuita. |
| Pruebas | Vitest (unitarias) + Playwright (E2E y capturas) | Verifica que una semilla produzca la misma imagen. |
| Calidad | ESLint + Prettier + Husky | Estilo consistente. |
| CI/CD | GitHub + Workers Builds (o GitHub Actions con Wrangler) | Despliegue automático en cada push y previews por rama. |

**Alternativa más liviana.** Three.js puro con TypeScript y lil-gui, sin React. Pesa menos y es más directo, pero el panel completo de opciones crece peor sin componentes.

## Arquitectura

*Diagram: Todo se genera en el navegador; Cloudflare sirve archivos y enlaces (arquitectura · navegador y Cloudflare)*

El navegador hace todo el trabajo 3D: la interfaz cambia el estado, el estado redibuja la escena y los generadores calculan la geometría en un Web Worker. Cloudflare solo entrega la app y guarda las escenas que se comparten con enlace corto.

## Despliegue en la capa gratuita de Cloudflare

La app cabe holgadamente en el plan gratuito: los archivos estáticos se sirven sin límite y solo el Worker de API consume cuota diaria. Se recomienda Workers con Static Assets en lugar de Pages, porque Cloudflare lo indica como opción para proyectos nuevos y concentra allí las funciones nuevas ([guía de migración](https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/)). Pages sigue funcionando si se prefiere.

| Servicio | Uso en el proyecto | Límite gratuito | Riesgo de pasarse |
| --- | --- | --- | --- |
| Workers Static Assets | Servir la SPA, modelos y texturas | Peticiones a estáticos gratis e ilimitadas | Nulo |
| Workers (API) | Enlaces cortos, reto diario | 100.000 peticiones/día, 10 ms de CPU por petición, 128 MB de memoria | Bajo: la API solo se llama al compartir |
| Workers KV | Guardar escenas por enlace corto | 100.000 lecturas/día, 1.000 escrituras/día, 1 GB | Medio en escrituras: limitar a escenas compartidas |
| D1 (v2) | Galería pública | 5 GB, 5 M filas leídas/día, 100.000 filas escritas/día | Bajo |
| R2 (opcional) | Miniaturas o HDRI pesados | Ver tabla de precios vigente | Bajo |
| Workers Builds | CI desde GitHub | 3.000 minutos de build/mes, 1 build a la vez | Bajo |
| Web Analytics | Métricas sin cookies | Gratis | Nulo |

**Cómo mantenerse dentro del plan gratuito**

- El estado de la escena viaja en la URL; KV solo se usa cuando el estado comprimido supera unos 2.000 caracteres.
- Toda la generación 3D ocurre en el navegador. El límite de 10 ms de CPU hace inviable generar mallas en el Worker.
- Limitar la creación de enlaces cortos por IP con reglas de rate limiting y Turnstile si aparece abuso.
- Activos pesados (HDRI, texturas) con hash en el nombre y caché inmutable de 1 año; cada archivo debe pesar menos de 25 MiB.
- Si se agota la cuota diaria, la app sigue funcionando: solo falla “crear enlace corto” y la interfaz ofrece la URL larga.

**Configuración mínima (`wrangler.jsonc`)**

```jsonc
{
  "name": "sketch-playground",
  "main": "./worker/index.ts",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./dist/client",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "kv_namespaces": [{ "binding": "SCENES", "id": "<id-del-namespace>" }]
}
```

**Pasos de publicación**

1. Crear cuenta gratuita en Cloudflare y el namespace KV con `wrangler kv namespace create SCENES`.
2. Conectar el repositorio de GitHub en Workers Builds (o usar `wrangler deploy` desde GitHub Actions).
3. Asignar el subdominio `*.workers.dev` o un dominio propio.
4. Activar Web Analytics y revisar las métricas de uso de Workers y KV en el panel.

Límites revisados el 16 de diciembre de 2026 en la documentación de Cloudflare: [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [KV limits](https://developers.cloudflare.com/kv/platform/limits), [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [planes](https://www.cloudflare.com/plans/).

## Estructura del proyecto y modelo de datos

Un solo repositorio contiene la SPA y el Worker. Los generadores son funciones puras `(semilla, parámetros) → geometría`, separadas de React para poder probarlas y ejecutarlas en un Web Worker.

```text
sketch-playground/
├─ src/
│  ├─ app/                 # rutas, layout, providers, i18n
│  ├─ scene/               # Canvas R3F, cámaras, controles, suelo, gizmos
│  ├─ lighting/            # luces, presets, manipulador visual, sol por hora
│  ├─ render-modes/        # PBR, gris plano, posterizado, contornos, falso color
│  ├─ generators/
│  │  ├─ core/             # PRNG con semilla, ruido, utilidades de malla
│  │  ├─ primitives/       # formas base y parámetros
│  │  ├─ compositions/     # composiciones aleatorias, revolución, orgánicos
│  │  ├─ heads/            # cabeza paramétrica, planos, guías Loomis
│  │  └─ landscapes/       # terreno, agua, vegetación, niebla
│  ├─ workers/             # Web Workers (Comlink) que llaman a generators/
│  ├─ drawing-aids/        # cuadrícula, horizonte, espejo, cuentagotas
│  ├─ practice/            # temporizador, sesiones, reto diario
│  ├─ ui/                  # panel, controles, atajos de teclado
│  ├─ state/               # stores Zustand, historial, (de)serialización
│  └─ io/                  # URL, IndexedDB, PNG, JSON, glTF
├─ worker/                 # Cloudflare Worker (Hono): /api/scenes, /api/daily
├─ public/                 # iconos, manifest, HDRI y texturas CC0
├─ tests/                  # Vitest + Playwright (capturas por semilla)
├─ docs/                   # este documento, decisiones (ADR)
├─ wrangler.jsonc
├─ vite.config.ts
└─ package.json
```

**Modelo de datos.** Una escena es un JSON serializable y versionado. Es lo que se guarda en la URL, en IndexedDB y en KV.

```ts
type Scene = {
  version: 1;                     // sube si cambia un generador
  seed: number;
  objects: SceneObject[];
  lights: Light[];
  camera: { type: 'perspective' | 'orthographic'; focalMm: number;
            position: Vec3; target: Vec3 };
  render: { mode: 'pbr' | 'flat' | 'values' | 'notan' | 'lines' | 'wire';
            valueSteps: number; outlines: boolean; ao: boolean };
  environment: { ground: boolean; background: string; fog?: Fog };
  aids: { grid?: '3x3' | '4x4' | string; horizon: boolean; mirror: boolean };
};

type SceneObject = {
  id: string;
  generator: 'primitive' | 'composition' | 'head' | 'landscape' | 'organic';
  params: Record<string, number | string | boolean>;  // entrada del generador
  transform: { position: Vec3; rotation: Vec3; scale: Vec3 };
  material: { color: string; roughness: number };
};
```

La geometría nunca se guarda: se regenera desde `generator + params + seed`. Por eso una escena compleja ocupa pocos KB.

**API del Worker**

| Método y ruta | Función | Almacenamiento |
| --- | --- | --- |
| `POST /api/scenes` | Recibe una escena (máx. 64 KB), valida el esquema y devuelve un id corto | KV con TTL de 365 días |
| `GET /api/scenes/:id` | Devuelve la escena guardada | KV con caché en el borde |
| `GET /api/daily` | Devuelve la semilla y el tipo de reto del día | Calculado, sin almacenamiento |

## Roadmap por fases

*Diagram: El MVP sale en unas 7 semanas; caras y retos llegan en v1 (roadmap · 4 fases, 3 hitos)*

Las duraciones son estimadas para una persona trabajando a medio tiempo. Cada hito exige que el sitio público siga funcionando dentro del plan gratuito de Cloudflare; el detalle de cada fase está en los IDs de Requerimientos funcionales.

## Criterios de aceptación, riesgos y decisiones abiertas

**Criterios de aceptación del MVP**

- [ ] Una persona sin instrucciones crea una composición aleatoria, mueve la luz y exporta un PNG en menos de 2 minutos.
- [ ] La misma URL abre la misma escena, píxel a píxel, en Chrome, Firefox y Safari (prueba con capturas de Playwright).
- [ ] La escena por defecto corre a ≥ 60 fps en un portátil de gama media y ≥ 30 fps en un móvil de gama media.
- [ ] Los modos gris plano, valores (2–7 niveles) y contornos funcionan con cualquier objeto y paisaje.
- [ ] El panel se usa completo con teclado y pasa una auditoría WCAG 2.1 AA automática sin errores críticos.
- [ ] El sitio está publicado en Cloudflare con despliegue automático desde la rama `main` y costo 0 USD.

**Riesgos**

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| Las caras procedurales se ven poco naturales | Alto: es la función más pedida por dibujantes | Partir de una malla base CC0 bien topologizada y deformarla con parámetros, en vez de construirla desde cero |
| Rendimiento pobre en móviles con sombras y postprocesado | Medio | Calidad adaptativa (RNF-03) y presets “ligero” por defecto en móvil |
| WebGPU inestable en algunos navegadores | Bajo | WebGL 2 como renderer por defecto; WebGPU como opción experimental |
| Abuso del endpoint de enlaces cortos | Bajo | Rate limiting, tamaño máximo, Turnstile |
| Cambios en un generador rompen URLs viejas | Medio | Campo `version` en la escena y generadores congelados por versión |

**Decisiones abiertas**

- ¿Nombre definitivo y dominio propio, o `*.workers.dev` al inicio?
- ¿React Three Fiber (recomendado) o Three.js puro?
- ¿Habrá galería pública con cuentas en v2, o todo queda anónimo?
- ¿Se acepta una malla base de cabeza de terceros (CC0) o debe ser 100 % propia?
- ¿Idiomas además de español e inglés?
