import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the landing page shows the steps, fits a phone and passes the WCAG 2.1 AA audit', async ({ page }) => {
  for (const path of ['/', '/en/']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', path === '/' ? 'es' : 'en');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  }
  const label = page.locator('.scrub output');
  await page.getByRole('button', { name: /^Square B2/ }).click();
  await expect(label).toHaveText('B2, Step 1: Place it');
  await page.getByRole('slider', { name: 'Drawing step' }).fill('5');
  await expect(label).toHaveText('Step 5: Contour');
  await expect(page.getByRole('button', { name: /Step 5: Contour$/ })).toHaveCount(9);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('a model on the landing page opens its guide, in the language of the page', async ({ page }) => {
  test.slow();
  await page.goto('/'); // Spanish page, English browser
  await page.getByRole('link', { name: /^Jarrón/ }).click();
  await expect(page.getByRole('region', { name: 'Guía de dibujo' }).getByRole('heading')).toContainText('Paso 1 de 6', { timeout: 20_000 });
  await expect(page).toHaveURL(/\/app\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('links shared before the app moved still open it', async ({ page }) => {
  await page.goto('/#s=broken');
  await expect(page).toHaveURL(/\/app\/#s=broken$/);
  await expect(page.locator('canvas').first()).toBeVisible();
});
