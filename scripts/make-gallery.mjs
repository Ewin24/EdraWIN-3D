// Renders public/gallery/<id>.jpg from the app itself. Needs a running server:
//   npm run dev   then   node scripts/make-gallery.mjs [http://localhost:5173/app/] [id ...]
import { mkdirSync } from 'node:fs';
import process from 'node:process';
import { chromium } from '@playwright/test';

const [url = 'http://localhost:5173/app/', ...only] = process.argv.slice(2);
mkdirSync('public/gallery', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader'] });
const newPage = () => browser.newPage({ viewport: { width: 480, height: 360 }, locale: 'en-US' });
const first = await newPage();
await first.goto(url);
const all = await first.evaluate(() => import('/src/guide/gallery.ts').then((m) => m.GALLERY.map((g) => g.id)));
await first.close();
const queue = all.filter((id) => !only.length || only.includes(id));

async function worker() {
  for (let id = queue.shift(); id; id = queue.shift()) {
    const page = await newPage();
    await page.goto(url);
    await page.locator(`.card:has(img[src="/gallery/${id}.jpg"])`).last().click();
    await page.waitForTimeout(700); // the worker has been asked by now
    await page.locator('.stage-busy').waitFor({ state: 'detached', timeout: 30_000 });
    await page.getByRole('button', { name: 'Exit guide' }).click();
    await page.getByRole('button', { name: 'Explore on my own' }).click();
    await page.addStyleTag({ content: '.panel, .panel-toggle, .guide-open { display: none !important; }' });
    await page.waitForTimeout(5000); // the scene is built again, then shadows settle
    await page.screenshot({ path: `public/gallery/${id}.jpg`, type: 'jpeg', quality: 80 });
    await page.close();
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
await browser.close();
