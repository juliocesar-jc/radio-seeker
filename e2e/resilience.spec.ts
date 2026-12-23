import { expect, test } from './fixtures';

const player = /^Abrir tela de reprodução:/;

test('nonsense in the address is ignored, never fatal', async ({ page }) => {
  for (const query of ['genre=zzz', 'sort=foo', 'hour=99', 'source=x&codec=y', 'country=%3Cb%3E']) {
    await page.goto(`/search?${query}`);
    await expect(page.locator('article').first()).toBeVisible();
  }
  await page.goto('/this/does/not/exist');
  await expect(page.getByText('Nada nesta frequência')).toBeVisible();
  await expect(page.getByRole('navigation')).toBeVisible();
});

test('back closes the player and stays on the page', async ({ page }) => {
  await page.goto('/discover');
  await page.goto('/search?q=jazz');
  await page.locator('article button').first().click();
  await page.getByRole('button', { name: player }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/q=jazz/);

  // Closing by hand must not leave a dead step behind in the history.
  await page.getByRole('button', { name: player }).click();
  await page.getByRole('button', { name: /Fechar tela/ }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.waitForTimeout(200);
  await page.goBack();
  await expect(page).toHaveURL(/discover/);
});

test('the player gives the focus back and keeps shortcuts to itself', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'keyboard only');
  await page.goto('/search?q=jazz');
  await page.locator('article button').first().click();
  const open = page.getByRole('button', { name: player });
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('/');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(open).toBeFocused();
});

test('leaving the player for the station page keeps the way back', async ({ page }) => {
  await page.goto('/search?q=jazz');
  await page.locator('article button').first().click();
  await page.getByRole('button', { name: player }).click();
  await page.getByRole('button', { name: 'Detalhes da rádio' }).click();
  await expect(page).toHaveURL(/station/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(/q=jazz/);
});

test('surprise moves on by itself when a station is silent', async ({ page }) => {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  await page.goto('/discover');
  await page.getByRole('button', { name: /aleatória/ }).click();
  await expect(page.getByText('Essa estava fora do ar. Tentando outra…')).toBeVisible({
    timeout: 15_000,
  });
});
