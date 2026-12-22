import { expect, test } from '@playwright/test';

test('two clicks from opening the app to the second drawing step', async ({ page }) => {
  test.slow(); // eight steps drawn by a software renderer
  await page.goto('/');
  await page.getByRole('button', { name: 'Head', exact: true }).click();
  const guide = page.getByRole('region', { name: 'Drawing guide' });
  await expect(guide.getByRole('heading')).toContainText('Step 1 of 8');
  await guide.getByRole('button', { name: 'Next' }).click();
  await expect(guide.getByRole('heading')).toContainText('Step 2 of 8');
  await expect(guide).toContainText('sphere for the skull');
  for (let i = 0; i < 6; i++) await guide.getByRole('button', { name: 'Next' }).click();
  await guide.getByRole('button', { name: 'Finish' }).click();
  await expect(guide).toHaveCount(0);
  // The menu comes back to pick another subject, and stays one click away after closing it.
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Explore on my own' }).click();
  await page.getByRole('button', { name: 'Draw step by step' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('a gallery scene opens with its guide', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vase', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Drawing guide' })).toBeVisible();
});

test('any image becomes a step-by-step guide, and a file that is not an image is refused', async ({ page }) => {
  test.slow();
  await page.goto('/');
  const input = page.getByLabel('Use my image');
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(/image/i);
  await input.setInputFiles('public/gallery/valley.jpg');
  const guide = page.getByRole('region', { name: 'Drawing guide' });
  await expect(guide.getByRole('heading')).toContainText('Step 1 of 8', { timeout: 20_000 });
  for (let i = 0; i < 5; i++) await guide.getByRole('button', { name: 'Next' }).click();
  await expect(guide.getByRole('list').getByRole('listitem').first()).toContainText('#');
  await guide.getByRole('button', { name: 'Exit guide' }).click();
  await expect(guide).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeVisible();
});
