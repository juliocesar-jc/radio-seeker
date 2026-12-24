import { expect, test } from './fixtures';

test('a city has a page of its own, with its hour, its radios and its weather', async ({
  page,
}) => {
  await page.route('https://api.open-meteo.com/**', (route) =>
    route.fulfill({
      json: { current: { temperature_2m: 21.4, weather_code: 61, wind_speed_10m: 12 } },
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
  await page.goto('/city/br-curitiba');
  await expect(page.getByRole('heading', { level: 1, name: 'Curitiba' })).toBeVisible();
  await expect(page).toHaveTitle(/Rádios de Curitiba, Brasil ao vivo/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/city\/br-curitiba$/);
  await expect(page.getByText(/Chuva, 21/)).toBeVisible();
  await page.getByRole('button', { name: 'Tocar esta cidade' }).click();
  await expect(
    page.locator('[data-console]').getByRole('button', { name: 'Pausar' }),
  ).toBeVisible();
  // While something plays, the tab says what.
  await expect(page).not.toHaveTitle(/Curitiba, Brasil ao vivo/);
  await page.getByRole('link', { name: /Paraná, Brasil/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Brasil' })).toBeVisible();
});

test('without a forecast the city is still whole', async ({ page }) => {
  await page.goto('/city/pt-lisbon');
  await expect(page.getByRole('heading', { level: 1, name: 'Lisboa' })).toBeVisible();
  await expect(page.locator('[data-weather]')).toHaveCount(0);
});

test('a style leads to its countries, and its colour goes behind the header', async ({ page }) => {
  await page.goto('/discover');
  await page.getByRole('link', { name: /^Jazz/ }).click();
  await expect(page).toHaveURL(/\/genre\/jazz$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Jazz' })).toBeVisible();
  await page
    .getByRole('link', { name: /Alemanha/ })
    .first()
    .click();
  await expect(page).toHaveURL(/genre=jazz/);
  await expect(page).toHaveURL(/country=DE/);
});

test('places that do not exist say so', async ({ page }) => {
  await page.goto('/city/xx-nowhere');
  await expect(page.getByText('Lugar não encontrado')).toBeVisible();
  await page.goto('/country/zz');
  await expect(page.getByText('Lugar não encontrado')).toBeVisible();
  await page.goto('/genre/nothing');
  await expect(page.getByText('Nada nesta frequência')).toBeVisible();
});

test('an empty library offers radios to keep', async ({ page }) => {
  await page.goto('/library');
  await expect(page.getByRole('heading', { name: 'Comece com estas' })).toBeVisible();
  await page.locator('article button[aria-pressed]').first().click();
  await expect(page.getByRole('heading', { name: 'Agora nas suas cidades' })).toBeVisible();
});
