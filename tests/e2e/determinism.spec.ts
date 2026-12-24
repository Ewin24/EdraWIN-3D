import { expect, test, type Page } from '@playwright/test';

/** Canvas image once two captures in a row match: fixed waits are too short on a loaded machine. */
async function stableShot(page: Page): Promise<Buffer> {
  const canvas = page.locator('canvas').first();
  // Element screenshots include whatever is drawn on top; panel text antialiasing is not part of the scene.
  await page.addStyleTag({ content: '.panel, .panel-toggle { display: none !important; }' });
  let last = await canvas.screenshot();
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(700);
    const next = await canvas.screenshot();
    if (next.equals(last)) return next;
    last = next;
  }
  throw new Error('the canvas never settled');
}

test('the same URL renders the same scene pixel for pixel', async ({ page, browser }) => {
  test.slow(); // three full page loads with software WebGL
  await page.goto('/app/');
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.getByRole('button', { name: 'Explore on my own' }).click();
  const seed = page.locator('#seed');
  await seed.fill('12345');
  await seed.press('Enter');
  await expect(seed).toHaveValue('12345');
  await page.getByText('Export and share', { exact: true }).click();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Link copied' })).toBeVisible();
  const url = await page.evaluate(() => location.href);
  expect(url).toContain('#s=');

  const shots: Buffer[] = [];
  for (let i = 0; i < 2; i++) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US', serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await p.goto(url);
    await expect(p.locator('canvas').first()).toBeVisible();
    await expect(p.getByRole('status').filter({ hasText: /Generating/ })).toHaveCount(0);
    shots.push(await stableShot(p));
    await ctx.close();
  }
  expect(shots[0].equals(shots[1])).toBe(true);
});
