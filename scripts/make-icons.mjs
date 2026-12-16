// Rasterizes public/favicon.svg into PWA PNG icons with Playwright's chromium.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const svg = readFileSync('public/favicon.svg', 'utf8');
// [file, canvas size, glyph scale] — maskable keeps the glyph inside the 80% safe zone.
const icons = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-512-maskable.png', 512, 0.6],
  ['apple-touch-icon.png', 180, 0.8],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, scale] of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0;background:#2b2b2b;display:grid;place-items:center;height:100vh">` +
      `<div style="width:${size * scale}px;height:${size * scale}px">${svg.replace(
        /<svg/,
        '<svg width="100%" height="100%"',
      )}</div></body>`,
  );
  await page.screenshot({ path: `public/icons/${file}`, omitBackground: false });
}
await browser.close();
