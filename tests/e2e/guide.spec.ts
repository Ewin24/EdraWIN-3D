import { expect, test } from '@playwright/test';

test('two clicks from opening the app to the second drawing step', async ({ page }) => {
  test.slow(); // eight steps drawn by a software renderer
  await page.goto('/app/');
  await page.getByRole('button', { name: /^Head / }).click();
  const guide = page.getByRole('region', { name: 'Drawing guide' });
  await expect(guide.getByRole('heading')).toContainText('Step 1 of 8');
  await guide.getByRole('button', { name: 'Next' }).click();
  await expect(guide.getByRole('heading')).toContainText('Step 2 of 8');
  await expect(guide).toContainText('circle for the skull');
  // Enlarge a square and come back; the view itself stays locked.
  await page.getByRole('button', { name: 'Enlarge square B2' }).click();
  await page.getByRole('button', { name: 'Leave square B2' }).click();
  // The learner's own drawing goes on top and comes off.
  await guide.getByLabel('Compare with my drawing').setInputFiles('public/gallery/portrait.jpg');
  await expect(page.getByAltText('Photo of your drawing')).toBeVisible();
  await guide.getByRole('button', { name: 'Remove my drawing' }).click();
  await expect(page.getByAltText('Photo of your drawing')).toHaveCount(0);
  // An unfinished guide can be resumed after closing the app.
  await page.reload();
  await page.getByRole('button', { name: /Continue where I left off/ }).click();
  await expect(guide.getByRole('heading')).toContainText('Step 2 of 8');
  for (let i = 0; i < 6; i++) await guide.getByRole('button', { name: 'Next' }).click();
  await guide.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(guide).toHaveCount(0);
  // The menu comes back to pick another subject, and stays one click away after closing it.
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Explore on my own' }).click();
  await page.getByRole('button', { name: 'Draw step by step' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('a gallery scene opens with its guide', async ({ page }) => {
  await page.goto('/app/');
  // The instructions come with the grid, not later: preparing the model can hold a slow computer for a while.
  const together = page.evaluate(() => new Promise<boolean>((done) => {
    new MutationObserver((_, o) => {
      if (!document.querySelector('.stage')) return;
      o.disconnect();
      done(document.querySelector('.guide') !== null);
    }).observe(document.body, { childList: true, subtree: true });
  }));
  await page.getByRole('button', { name: /^Vase / }).click();
  await expect(page.getByRole('region', { name: 'Drawing guide' })).toBeVisible();
  expect(await together).toBe(true);
});

test('any image becomes a step-by-step guide, and a file that is not an image is refused', async ({ page }) => {
  test.slow();
  await page.goto('/app/');
  const input = page.getByLabel('Use my image');
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByRole('dialog').getByRole('status')).toContainText(/image/i);
  await input.setInputFiles('public/gallery/valley.jpg');
  const guide = page.getByRole('region', { name: 'Drawing guide' });
  await expect(guide.getByRole('heading')).toContainText('Step 1 of 8', { timeout: 20_000 });
  for (let i = 0; i < 5; i++) await guide.getByRole('button', { name: 'Next' }).click();
  await expect(guide.getByRole('list', { name: /Base colors/ }).getByRole('listitem').first()).toContainText('#');
  await guide.getByRole('button', { name: 'Exit guide' }).click();
  await expect(guide).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('an enlarged square stays clear under the pointer, and the step buttons never move', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 1300 }); // taller than the text of a step
  await page.goto('/app/');
  await page.getByRole('button', { name: /^Vase / }).click();
  await page.getByRole('button', { name: 'Enlarge square B2' }).click();
  const whole = page.getByRole('button', { name: 'Leave square B2' });
  await whole.hover();
  await expect(whole).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  // The small map goes straight to another square.
  await page.getByRole('button', { name: 'Enlarge square C2' }).click();
  await page.getByRole('button', { name: 'Leave square C2' }).click();
  await expect(page.getByRole('button', { name: 'Enlarge square B2' })).toBeVisible();

  const guide = page.getByRole('region', { name: 'Drawing guide' });
  const next = guide.getByRole('button', { name: /^(Next|Finish)$/ });
  const first = await next.boundingBox();
  while ((await next.textContent()) === 'Next') {
    await next.click();
    expect(await next.boundingBox()).toEqual(first);
  }
});
