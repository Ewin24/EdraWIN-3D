// Renders the pictures of the landing page from the app itself, one per step of each model: <out>/<id>-<step>.webp.
// Needs a running server:  npm run dev   then   node scripts/make-landing.mjs [http://localhost:5173/app/] [out] [id ...]
/* global Buffer, OffscreenCanvas, btoa, console, createImageBitmap, fetch */
import { mkdirSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';

const [url = 'http://localhost:5173/app/', out = 'public/landing', ...only] = process.argv.slice(2);
const SUBJECTS = ['portrait', 'pointing', 'walking', 'horse', 'bird', 'vase', 'table', 'valley'];
const queue = SUBJECTS.filter((id) => !only.length || only.includes(id));
const AZIMUTHS = [-110, -55, 0, 55, 110];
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
  if (id !== 'portrait') return;
  for (const [i, azimuth] of AZIMUTHS.entries()) {
    await page.evaluate(async (azimuth) => (await import('/src/state/store.ts')).useSceneStore.getState().updateKeyLight({ azimuth }), azimuth);
    await shot(`light-${i + 1}`);
  }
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
    await model(page, id);
    if (id === 'valley') {
      await page.goto(url);
      await image(page);
    }
    await page.close();
  }
}
await Promise.all([worker(), worker(), worker()]);
await browser.close();
