import { expect, test } from '@playwright/test';

test('two clicks from opening the app to the second drawing step', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Head', exact: true }).click();
  const guide = page.getByRole('region', { name: 'Drawing guide' });
  await expect(guide.getByRole('heading')).toContainText('Step 1 of 6');
  await guide.getByRole('button', { name: 'Next' }).click();
  await expect(guide.getByRole('heading')).toContainText('Step 2 of 6');
  await expect(guide).toContainText('sphere of the skull');
  for (let i = 0; i < 4; i++) await guide.getByRole('button', { name: 'Next' }).click();
  await guide.getByRole('button', { name: 'Finish' }).click();
  await expect(guide).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Draw step by step' })).toBeVisible();
});

test('a gallery scene opens with its guide', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vase', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Drawing guide' })).toBeVisible();
});
