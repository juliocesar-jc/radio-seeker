import { expect, test } from './fixtures';

test('plays a station, opens the player and pauses', async ({ page }) => {
  await page.goto('/search?q=bossa');
  await page.locator('article button').first().click();
  const open = page.getByRole('button', { name: /Abrir tela de reprodução:/ });
  await open.click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Ao vivo')).toBeVisible();
  await sheet.getByRole('button', { name: 'Pausar' }).click();
  await expect(sheet.getByRole('button', { name: 'Tocar' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('keeps favorites after a reload', async ({ page }) => {
  await page.goto('/search?q=bossa');
  const first = page.locator('article').first();
  const name = await first.locator('a, h3').first().innerText();
  await first.getByRole('button', { name: /favorit/i }).click();
  await page.goto('/library');
  await expect(page.locator('article')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('article').first()).toContainText(name);
});
