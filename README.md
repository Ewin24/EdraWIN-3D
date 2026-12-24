# Sketch Playground 3D

A browser app for drawing practice: build or generate a 3D scene, light it, and draw from it. Everything runs on the client, works offline as an installable PWA, and needs no account. The UI is available in Spanish and English.

## Features

- **Landing page** at `/` (Spanish) and `/en/`: static HTML with pictures rendered by the app itself. The app lives at `/app/`; `/app/?draw=<gallery id>` opens a guide directly.
- **Start screen and guides:** pick a subject or a gallery scene and get a step-by-step drawing guide with its own stages (a head goes from skull ball to axes, planes, contour and values; a figure from skeleton to volumes). The menu comes back when a guide ends and is always one click away.
- **Made for drawing on paper:** every step has two to four short tasks to tick off, a self-check, the usual mistake and a rough time. The reference sits in a frame with the proportions of your sheet and a labelled 3x3 grid; the view stays locked, and touching a square enlarges it. Skeletons and face axes are drawn stroke by stroke. You can peek at the finished model, lay a photo of your own drawing over it to compare (it never leaves the device), and continue later where you left off.
- **Your own image:** pick, drop or paste any picture and it becomes eight steps, from big masses to contour, values, base colors with a palette, and finish. It is analysed in the browser and never uploaded.
- **Subjects:** primitives with editable parameters, plane cuts, noise-deformed organic and lathe shapes, preset compositions, sculpted heads with hair, Loomis guides and expressions, posed human figures and hands, animals (dog, cat, horse, bird, fish), invented creatures, terrain presets and seeded random worlds (also blocky). The same seed gives the same scene.
- **Lighting:** directional light with a drag pad and highlight placement, point, spot and rim lights, presets, day/night cycle, HDRI environments.
- **Render modes:** PBR, flat grey, tonal values, notan, lines, pencil hatching, charcoal, false colors, wireframe, construction lines, ambient occlusion.
- **Camera and drawing aids:** quick views, focal length, orthographic, saved cameras, clipping and section planes, paper frames, grid, horizon and vanishing points, mirror, value picker.
- **Practice:** timer that changes subject, angle or light, plus a daily challenge.
- **Export and share:** PNG, PDF/PNG reference sheets, JSON import/export, GLB, scenes saved in the browser, links that carry the scene (optional short links).

## Quick start

Requires Node 24.

```sh
npm ci
npm run dev
```

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | Vite dev server (no Worker API) |
| `npm run build` | Type check and build to `dist/client` |
| `npm run preview` | Serve the build (no Worker API) |
| `npm test` | Vitest unit tests |
| `npm run e2e` | Playwright on Chromium (`npx playwright install chromium` first; `E2E_ALL=1` adds Firefox and WebKit) |
| `node scripts/make-landing.mjs` | Re-render the landing page pictures (dev server running) after changing models or guide steps |
| `node scripts/make-gallery.mjs` | Re-render the gallery thumbnails (dev server running) after editing `src/guide/gallery.ts` |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run deploy` | `wrangler deploy` (build first) |

To run the API locally: `npm run build && npx wrangler dev`.

## Architecture

A React app with react-three-fiber (three.js) and a Zustand store holding one serializable scene, with undo history in zundo. `src/generators` turns seeds and parameters into geometry (terrain, worlds and sculpted bodies run in Web Workers; `src/generators/sculpt` melts simple volumes into one skin), `src/photo` turns an image into drawing steps, `src/scene` renders it, `src/ui` is the control panel. `src/landing` holds the landing page: one template and one JSON of texts per language, filled in at build time by `vite.config.ts`. `worker/index.ts` is a small Cloudflare Worker: `GET /api/daily`, `POST /api/scenes` and `GET /api/scenes/:id` (short links in KV).

## Deploying to Cloudflare

The app is deployed as a Worker with static assets (`wrangler.jsonc`). Use one of these routes:

- **Workers Builds:** connect the repository in the Cloudflare dashboard, with build command `npm run build` and deploy command `npx wrangler deploy`. The Worker name must match `name` in `wrangler.jsonc`.
- **GitHub Actions:** add the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Pushes to `main` deploy after tests pass; without the token the deploy step is skipped.

Optional settings:

- **Short links:** run `npx wrangler kv namespace create SCENES` and put the id in `wrangler.jsonc`. Without it the app copies the long URL. Links expire after one year. Creation is limited to about 10 per minute per IP ([Workers Rate Limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), counted per Cloudflare location, so it is approximate); the IP is only used as the limiter key and is not stored by the app.
- **Analytics:** set `VITE_CF_BEACON_TOKEN` at build time to add the cookie-free [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/) beacon, which drops the query string and hash (where scenes live) from reported URLs. Without it nothing is added. In Workers Builds, set it as a build variable; for GitHub Actions, as a repository variable.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl/Cmd+Z` | Undo |
| `Ctrl/Cmd+Shift+Z` or `Ctrl/Cmd+Y` | Redo |
| `W` / `E` / `R` | Move / rotate / scale the selected object |
| `M` | Mirror the view |
| `←` / `→` | Previous / next step of the guide |

## License

Code: [MIT](LICENSE). The HDRI maps in `public/hdri` are CC0, from Poly Haven (see [`public/hdri/LICENSE.txt`](public/hdri/LICENSE.txt)).
