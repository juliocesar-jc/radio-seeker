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
