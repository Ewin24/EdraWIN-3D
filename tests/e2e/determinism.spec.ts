import { expect, test, type Page } from '@playwright/test';

const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

test('the same URL renders the same scene pixel for pixel', async ({ page, browser }) => {
  await page.goto('/');
  await expect(page.locator('canvas').first()).toBeVisible();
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
    await p.waitForTimeout(1500);
    await settle(p);
    shots.push(await p.locator('canvas').first().screenshot());
    await ctx.close();
  }
  expect(shots[0].equals(shots[1])).toBe(true);
});
