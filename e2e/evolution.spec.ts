import { expect, test } from './fixtures';

test('keeps the first version running at /old', async ({ page }) => {
  await page.goto('/old');
  await expect(page.getByText('Top clicked radio stations')).toBeVisible();
  await expect(page).toHaveURL(/\/old$/);
});

test('moves the needle between versions with the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/evolution');
  const needle = page.getByRole('slider', { name: 'Quanto da versão antiga aparece' });
  await expect(needle).toHaveValue('50');
  await needle.press('ArrowRight');
  await expect(needle).toHaveValue('51');
  await page.getByRole('button', { name: 'Celular', exact: true }).click();
  await expect(page.getByAltText('Versão nova, tela: Celular')).toBeVisible();
});

test('runs one search through both versions', async ({ page }) => {
  let asked = '';
  await page.route('https://de1.api.radio-browser.info/**', (route) => {
    asked = new URL(route.request().url()).searchParams.get('name') ?? '';
    return route.fulfill({ json: [], headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/evolution');
  const before = page.getByRole('region', { name: 'Versão antiga' });
  const after = page.getByRole('region', { name: 'Versão nova' });
  await expect(before).toContainText('Nenhuma rádio encontrada');
  expect(asked).toBe('curitba');
  await expect(after.locator('article').first()).toContainText(/Curitiba/i);
});

test('says so when the old directory does not answer', async ({ page }) => {
  await page.goto('/evolution');
  await expect(page.getByRole('region', { name: 'Versão antiga' })).toContainText('não respondeu');
  await expect(page.getByRole('region', { name: 'Versão nova' }).locator('article')).toHaveCount(5);
});

test('shows what did not exist before, and leads to it', async ({ page }) => {
  await page.goto('/evolution');
  const news = page.locator('section').filter({
    has: page.getByRole('heading', { name: 'O que não existia' }),
  });
  await expect(news.locator('img')).toHaveCount(7);
  for (const picture of await news.locator('img').all()) {
    await picture.scrollIntoViewIfNeeded();
    // Really there, and not a blank frame.
    await expect
      .poll(() => picture.evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(300);
  }
  await expect(page.getByText(/O catálogo de hoje tem [\d.]+ rádios/)).toBeVisible();
  await news.getByRole('link', { name: /Modo carro/ }).click();
  await expect(page).toHaveURL(/\/car$/);
  await page.getByRole('button', { name: 'Sair do modo carro' }).click();
  await expect(page).toHaveURL(/\/evolution$/);
});
