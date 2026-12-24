import { expect, test } from './fixtures';

const main = (page: import('@playwright/test').Page) => page.getByRole('main');

test('stations without a genre can join the results', async ({ page }) => {
  await page.goto('/search?genre=jazz&country=BR');
  const total = page.getByText(/^[\d.]+ rádios$/).first();
  await expect(total).toBeAttached();
  const before = await total.textContent();
  await page.getByRole('button', { name: 'Incluir também' }).click();
  await expect(page).toHaveURL(/unstyled=true/);
  await expect(total).not.toHaveText(before ?? '');
  await expect(
    page.getByRole('button', { name: 'Remover filtro Sem estilo informado' }),
  ).toBeVisible();
});

test('a station marked as broken steps back, and comes back', async ({ page }) => {
  await page.goto('/search?q=jazz');
  await main(page).locator('article a').first().click();
  await expect(page).toHaveURL(/\/station\//);
  const broken = page.getByRole('button', { name: 'Não funciona?' });
  await expect(broken).toBeVisible();
  const name = (await page.getByRole('heading', { level: 1 }).textContent()) ?? '';
  await broken.click();
  await expect(page.getByRole('status').filter({ hasText: 'não aparece mais' })).toContainText(
    name,
  );
  await expect(main(page).getByRole('link', { name: 'Avisar no GitHub' })).toHaveAttribute(
    'href',
    /github\.com\/juliocesar-jc\/radio-seeker\/issues\/new/,
  );
  await page.reload();
  await expect(main(page).getByText('Você marcou que não funciona')).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar de novo' }).click();
  await expect(page.getByRole('button', { name: 'Não funciona?' })).toBeVisible();
});

test('a favorite removed by mistake returns to its place', async ({ page }) => {
  await page.goto('/discover');
  const hearts = main(page).getByRole('button', { name: 'Adicionar às favoritas' });
  for (let i = 0; i < 3; i++) await hearts.nth(i * 2).click();
  await page.goto('/library');
  const cards = main(page).locator('article');
  await expect(cards).toHaveCount(3);
  const before = await cards.allTextContents();
  await cards.nth(1).getByRole('button', { name: 'Remover das favoritas' }).click();
  await expect(cards).toHaveCount(2);
  await page.getByRole('status').getByRole('button', { name: 'Desfazer' }).click();
  await expect(cards).toHaveCount(3);
  expect(await cards.allTextContents()).toEqual(before);
});

test('a station without HTTPS plays in a window of its own', async ({ page, context }) => {
  await page.goto('/search?insecure=true&country=ES');
  await expect(main(page).locator('article').first()).toBeVisible();
  // Every day a few more of them turn out to answer over HTTPS: look further down the list.
  await expect(async () => {
    await page.evaluate(() => scrollBy(0, innerHeight * 0.8));
    await expect(main(page).getByText('HTTP', { exact: true }).first()).toBeVisible({
      timeout: 400,
    });
  }).toPass();
  await main(page)
    .locator('article', { hasText: 'HTTP' })
    .first()
    .getByRole('link')
    .first()
    .click();
  const opened = context.waitForEvent('page');
  await page.getByRole('button', { name: 'Abrir em janela à parte' }).click();
  expect(await opened).toBeTruthy();
});
