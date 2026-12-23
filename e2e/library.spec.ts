import { expect, test } from './fixtures';

test('numbers favorites and plays them from the keyboard', async ({ page, isMobile }) => {
  await page.goto('/search?q=jazz');
  const hearts = page.locator('article').getByRole('button', { name: 'Adicionar às favoritas' });
  await hearts.first().click();
  await hearts.first().click();
  await page.goto('/library');
  const presets = page.getByRole('region', { name: 'Memórias' }).getByRole('button');
  await expect(presets).toHaveCount(9);
  const second = (await presets.nth(1).getAttribute('title')) ?? '';
  await expect(presets.nth(2)).toBeDisabled();
  if (isMobile) await presets.nth(1).click();
  else await page.keyboard.press('2');
  await expect(presets.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: `Abrir tela de reprodução: ${second}` }),
  ).toBeVisible();
});
