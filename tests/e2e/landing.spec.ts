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

test('the studio lamp and its two looks respond, and pictures end up drawn', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/en/');
  await page.locator('#studio').scrollIntoViewIfNeeded();
  const canvas = page.locator('.stage canvas');
  const pixels = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const lamp = page.getByRole('slider', { name: 'Light position' });
  const at = () => page.locator('.lamp').getAttribute('transform');
  await lamp.focus();
  await page.keyboard.press('Home'); // also stops the lamp's own first move
  await expect.poll(at).toMatch(/^translate\(45/);
  await page.waitForLoadState('networkidle');
  const left = await pixels();
  await page.keyboard.press('End');
  await expect.poll(at).toMatch(/^translate\(714/);
  const right = await pixels();
  expect(right).not.toBe(left);
  await page.getByText('Three tones', { exact: true }).click();
  await expect.poll(pixels).not.toBe(right);
  await page.locator('.tools').scrollIntoViewIfNeeded();
  await expect(page.locator('.lens .on')).toHaveCount(1);
  await page.locator('#models h2').scrollIntoViewIfNeeded();
  await expect(page.locator('#models h2')).toHaveClass('in');
  expect(errors).toEqual([]);
});

test('with reduced motion every picture is in its final state from the start', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/');
  await expect(page.locator('html')).not.toHaveClass(/motion/);
  await expect(page.locator('.sheet button').first()).toHaveAttribute('data-step', '5');
  expect(await page.locator('.end h2').evaluate((h) => getComputedStyle(h).clipPath)).toBe('none');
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
