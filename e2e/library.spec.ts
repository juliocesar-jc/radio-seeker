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

test('keeps favourites in a collection and sends it in a link', async ({
  page,
  isMobile,
  browserName,
}) => {
  await page.goto('/search?q=jazz');
  const hearts = page.locator('article').getByRole('button', { name: 'Adicionar às favoritas' });
  await hearts.first().click();
  await hearts.first().click();
  await page.goto('/library');
  const shelf = page.getByRole('region', { name: 'Coleções' });
  await shelf.getByRole('button', { name: 'Nova coleção' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nome da coleção').fill('Manhã / café');
  await dialog.getByRole('checkbox').first().check({ force: true });
  await dialog.getByRole('button', { name: /^Salvar/ }).click();
  await expect(shelf.getByRole('button', { name: /Manhã \/ café/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('article')).toHaveCount(1);
  const name = await page.locator('article a').first().innerText();
  // Nothing sticks out to the side.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  if (isMobile) expect(await page.evaluate(() => innerWidth)).toBe(page.viewportSize()?.width);

  if (!isMobile) {
    if (browserName === 'chromium')
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await shelf.getByRole('button', { name: 'Compartilhar coleção' }).click();
    await expect(page.getByText('Link copiado')).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    // Somebody who has nothing here opens it.
    await page.evaluate(() => localStorage.clear());
    await page.goto(link);
    await expect(page.getByRole('heading', { level: 1, name: 'Manhã / café' })).toBeVisible();
    await expect(page.locator('article').getByRole('link', { name })).toBeVisible();
    await page.getByRole('button', { name: 'Guardar na Biblioteca' }).click();
    await expect(page.getByRole('region', { name: 'Coleções' }).getByText('1 rádio')).toBeVisible();
  } else {
    await shelf.getByRole('button', { name: 'Excluir coleção' }).click();
    await expect(shelf.getByRole('button', { name: /Manhã/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Desfazer' }).click();
    await expect(shelf.getByRole('button', { name: /Manhã/ })).toBeVisible();
  }
});

test('a broken collection link says so', async ({ page }) => {
  await page.goto('/tape#nada');
  await expect(page.getByText('Este link está incompleto')).toBeVisible();
});
