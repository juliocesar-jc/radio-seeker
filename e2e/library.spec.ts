import { expect, test } from './fixtures';

test('numbers favorites and plays them from the keyboard', async ({ page, isMobile }) => {
  await page.goto('/search?q=jazz');
  const hearts = page.locator('article').getByRole('button', { name: 'Adicionar às favoritas' });
  await hearts.first().click();
  await hearts.first().click();
  await page.goto('/library');
  const memories = page.getByRole('region', { name: 'Memórias' });
  const presets = memories.getByRole('button', { name: /^\d: / });
  await expect(presets).toHaveCount(2);
  const second = (await presets.nth(1).getAttribute('data-tip')) ?? '';
  await expect(memories.getByRole('link', { name: '3: Adicionar' })).toBeVisible();
  if (isMobile) await presets.nth(1).click();
  else await page.keyboard.press('2');
  await expect(presets.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: `Abrir tela de reprodução: ${second}` }),
  ).toBeVisible();
});

test('moves a memory to another number without dragging', async ({ page }) => {
  await page.goto('/search?q=jazz');
  const hearts = page.locator('article').getByRole('button', { name: 'Adicionar às favoritas' });
  await hearts.first().click();
  await hearts.first().click();
  await page.goto('/library');
  const memories = page.getByRole('region', { name: 'Memórias' });
  const name =
    (await memories.getByRole('button', { name: /^1: / }).getAttribute('data-tip')) ?? '';
  await memories.getByRole('button', { name: 'Organizar' }).click();
  await memories.getByRole('button', { name: /^1: / }).press('Enter');
  await memories.getByRole('button', { name: /^5: / }).press('Enter');
  await memories.getByRole('button', { name: 'Pronto' }).click();
  await page.reload();
  await expect(memories.getByRole('button', { name: `5: ${name}` })).toBeVisible();
  await expect(memories.getByRole('link', { name: '1: Adicionar' })).toBeVisible();
});

test('opens a window over the city of a favorite and plays it', async ({ page }) => {
  await page.goto('/search?q=radio&country=PT');
  await page.getByRole('button', { name: 'Adicionar às favoritas' }).first().click();
  await page.goto('/library');
  const cities = page.getByRole('region', { name: 'Agora nas suas cidades' });
  await expect(cities.getByText(/^\d\d:\d\d$/)).toBeVisible();
  await cities.getByRole('button', { name: /^Tocar / }).click();
  await expect(cities.getByRole('button', { name: 'Pausar' })).toBeVisible();
});
