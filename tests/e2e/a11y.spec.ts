import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const audit = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target).join(' | ')}`);
};

test('start screen, panel and guide pass the automatic WCAG 2.1 AA audit', async ({ page }) => {
  test.slow(); // four audits
  await page.goto('/app/');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect.soft(await audit(page), 'start screen').toEqual([]);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  expect.soft(await audit(page), 'panel').toEqual([]);

  // The whole path works from the keyboard.
  await page.getByRole('button', { name: 'Draw step by step' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Basic shapes' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Drawing guide' }).getByRole('heading')).toBeFocused();
  expect.soft(await audit(page), 'guide').toEqual([]);

  await page.getByRole('button', { name: 'Exit guide' }).click();
  await page.getByLabel('Use my image').setInputFiles('public/gallery/valley.jpg');
  await expect(page.getByRole('region', { name: 'Drawing guide' }).getByRole('heading')).toBeFocused({ timeout: 20_000 });
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Next' }).click();
  expect.soft(await audit(page), 'image guide').toEqual([]);
});
