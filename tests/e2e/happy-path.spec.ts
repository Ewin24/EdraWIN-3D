import { expect, test } from '@playwright/test';

test('main flow: generate, light, export, share', async ({ page }) => {
  await page.goto('/app/');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 3000 });
  await page.getByRole('button', { name: 'Explore on my own' }).click();

  const seed = page.locator('#seed');
  const before = await seed.inputValue();
  await page.getByRole('button', { name: 'Random', exact: true }).click();
  await expect(seed).not.toHaveValue(before);

  const intensity = page.getByLabel(/^Intensity/).first();
  const i0 = await intensity.inputValue();
  await intensity.fill(i0 === '5' ? '6' : '5');
  await expect(intensity).not.toHaveValue(i0);

  await page.getByText('Export and share', { exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PNG' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/i);

  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Link copied' })).toBeVisible();
  expect(await page.evaluate(() => location.hash)).toMatch(/^#s=/);
});
