import { expect, test } from './fixtures';

test('explains an icon to the pointer and to the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'There is no pointer to rest on anything.');
  await page.goto('/discover');
  const surprise = page.getByRole('button', { name: 'Viajar para uma rádio aleatória' });
  const tooltip = page.locator('.tooltip');
  await surprise.hover();
  await expect(tooltip).toHaveText('Viajar para uma rádio aleatóriaS');
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();

  await page.mouse.move(5, 300);
  await page.getByRole('navigation').getByRole('link', { name: 'Descobrir' }).focus();
  await page.keyboard.press('Tab');
  await expect(tooltip).toContainText('Viajar para uma rádio aleatória');
  const box = await tooltip.boundingBox();
  const target = await surprise.boundingBox();
  if (!box || !target) throw new Error('not on screen');
  expect(box.y + box.height).toBeLessThanOrEqual(target.y);
});

test("nothing is left to the browser's own titles", async ({ page }) => {
  for (const path of ['/', '/discover', '/search', '/library']) {
    await page.goto(path);
    await expect(page.getByRole('navigation').first()).toBeVisible();
    await expect(page.locator('[title]')).toHaveCount(0);
  }
});
