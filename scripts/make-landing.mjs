// Renders the pictures of the landing page from the app itself, one per step of each model: <out>/<id>-<step>.webp.
// Needs a running server:  npm run dev   then   node scripts/make-landing.mjs [http://localhost:5173/app/] [out] [id ...]
/* global Buffer, OffscreenCanvas, btoa, console, createImageBitmap, fetch */
import { mkdirSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';

const [url = 'http://localhost:5173/app/', out = 'public/landing', ...only] = process.argv.slice(2);
const SUBJECTS = ['portrait', 'pointing', 'walking', 'horse', 'bird', 'vase', 'table', 'valley'];
// The dark studio at the end of the page: the same head lit along an arc in two looks, and one strip per feature.
const STUDIO = ['light-natural', 'light-tones', 'lens', 'faces', 'poses', 'views'];
const queue = [...SUBJECTS, ...STUDIO].filter((id) => !only.length || only.includes(id));
const LOOKS = { natural: {}, tones: { mode: 'values', valueSteps: 3 } };
const FACES = [
  {},
  { hair: 1, jaw: 1.25, noseLength: 1.2, noseWidth: 1.25, chin: 1.2, ears: 1.2, smile: 0.5 },
  { hair: 2, jaw: 0.85, cheekbones: 1, eyeSize: 1.25, lips: 1.3, noseLength: 0.8, smile: 0.9 },
  { hair: 0, jaw: 1.15, noseLength: 1.1, ears: 1.2, smile: 0.2 },
];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader'] });

/** Saves a PNG data URL as WebP, using the browser's own encoder. */
async function save(page, name, src) {
  const webp = await page.evaluate(async (src) => {
    const img = await createImageBitmap(await (await fetch(src)).blob());
    const c = new OffscreenCanvas(img.width, img.height);
    c.getContext('2d').drawImage(img, 0, 0);
    const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.82 })).arrayBuffer());
    return btoa(bytes.reduce((s, b) => s + String.fromCharCode(b), ''));
  }, src);
  writeFileSync(`${out}/${name}.webp`, Buffer.from(webp, 'base64'));
}
const settle = async (page) => {
  await page.waitForTimeout(700); // the worker has been asked by now
  await page.locator('.stage-busy').waitFor({ state: 'detached', timeout: 30_000 });
  await page.waitForTimeout(1500); // shadows
};

async function model(page, id) {
  await page.locator(`.card:has(img[src="/gallery/${id}.jpg"])`).last().click();
  await page.locator('.guide-steps').waitFor();
  const { x, y, width, height } = await page.locator('.stage-frame').boundingBox();
  await page.addStyleTag({ content: '.stage, .panel-toggle { opacity: 0 !important; }' });
  const shot = async (name) => {
    await settle(page);
    const png = await page.screenshot({ clip: { x: x + 1, y: y + 1, width: width - 2, height: height - 2 } });
    await save(page, name, `data:image/png;base64,${png.toString('base64')}`);
  };
  if (id !== 'valley')
    // Cut out on white paper.
    await page.evaluate(async () => {
      const { useSceneStore } = await import('/src/state/store.ts');
      const { scene, setScene } = useSceneStore.getState();
      setScene({ ...scene, environment: { ...scene.environment, ground: false, backgroundMode: 'color', background: '#ffffff' } });
    });
  const steps = page.locator('.guide-steps button');
  const n = await steps.count();
  for (let i = 1; i <= n; i++) {
    if (id !== 'portrait' && i !== n - 3 && i !== n) continue;
    await steps.nth(i - 1).click();
    await shot(id === 'portrait' ? `portrait-${i}` : `${id}-${i === n ? 'done' : 'line'}`);
  }
}

/** One part of the dark studio, saved as studio-<part>-<n>.webp. */
async function studio(page, part) {
  await page.locator(`.card:has(img[src="/gallery/${part === 'poses' ? 'walking' : 'portrait'}.jpg"])`).last().click();
  await page.locator('.guide-steps button').last().click();
  const { x, y, width, height } = await page.locator('.stage-frame').boundingBox();
  await page.addStyleTag({ content: '.stage, .panel-toggle { opacity: 0 !important; }' });
  let n = 0;
  const shot = async (patch, wait = settle) => {
    await page.evaluate(async ({ params, camera, light, render }) => {
      const s = (await import('/src/state/store.ts')).useSceneStore.getState();
      const env = { ...s.scene.environment, ground: false, backgroundMode: 'color', background: '#1d2023' };
      const key = { ...s.scene.lights.key, intensity: 3.8, ...light };
      const [object] = s.scene.objects;
      s.setScene({
        ...s.scene,
        environment: env,
        lights: { ...s.scene.lights, ambient: 0.08, fill: 0.05, key },
        camera: { ...s.scene.camera, ...camera },
        render: { ...s.scene.render, outlines: false, ...render },
        objects: [{ ...object, params: { ...object.params, ...params } }],
      });
    }, patch);
    await wait(page);
    const png = await page.screenshot({ clip: { x: x + 1, y: y + 1, width: width - 2, height: height - 2 } });
    await save(page, `studio-${part}-${++n}`, `data:image/png;base64,${png.toString('base64')}`);
  };
  // Camera on a circle around the head, at eye level.
  const around = (deg, distance = 7.4, focalMm = 50, height = 1.5) => {
    const a = (deg * Math.PI) / 180;
    return { focalMm, target: [0, 1.25, 0], position: [Math.sin(a) * distance, height, Math.cos(a) * distance] };
  };
  const side = { azimuth: -40, elevation: 38 };
  if (part.startsWith('light-')) {
    const view = 34;
    const render = LOOKS[part.slice(6)];
    await shot({ camera: around(view, 6.5, 50, 2.6), render });
    n = 0;
    // The lamp hangs on a half circle in front of the head, from left (170 degrees) to right (10): see landing.ts.
    for (let t = 170; t >= 10; t -= 10) {
      const [lx, ly, lz] = [Math.cos((t * Math.PI) / 180), Math.sin((t * Math.PI) / 180), 0.5];
      const light = { azimuth: view + (Math.atan2(lx, lz) * 180) / Math.PI, elevation: (Math.atan2(ly, Math.hypot(lx, lz)) * 180) / Math.PI };
      await shot({ light }, (p) => p.waitForTimeout(900));
    }
  }
  if (part === 'lens') for (const mm of [16, 24, 35, 60, 135]) await shot({ camera: around(20, (7.4 * mm) / 50, mm), light: side });
  if (part === 'faces') for (const params of FACES) await shot({ params, camera: around(20), light: side });
  if (part === 'views') for (const deg of [0, 45, 90, 180]) await shot({ camera: around(deg), light: { ...side, azimuth: deg - 50 } });
  if (part === 'poses') for (const pose of ['contrapposto', 'walk', 'reach']) await shot({ params: { pose }, light: side });
}

/** The image guide over one of our own pictures. */
async function image(page) {
  await page.getByLabel('Use my image').setInputFiles(`${out}/valley-done.webp`);
  await page.locator('.photo-stage img').waitFor({ timeout: 30_000 });
  for (const [i, name] of [[2, 'masses'], [3, 'line'], [6, 'colors']]) {
    await page.locator('.guide-steps button').nth(i - 1).click();
    await save(page, `image-${name}`, await page.locator('.photo-stage img').getAttribute('src'));
  }
  console.log('palette:', (await page.locator('.photo-palette code').allTextContents()).join(' '));
}

async function worker() {
  for (let id = queue.shift(); id; id = queue.shift()) {
    const page = await browser.newPage({ viewport: { width: 1240, height: 800 }, locale: 'en-US', reducedMotion: 'reduce' });
    await page.goto(url);
    await (STUDIO.includes(id) ? studio : model)(page, id);
    if (id === 'valley') {
      await page.goto(url);
      await image(page);
    }
    await page.close();
  }
}
await Promise.all([worker(), worker(), worker()]);
await browser.close();
