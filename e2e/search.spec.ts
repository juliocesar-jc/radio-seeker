import { expect, test } from './fixtures';

test('finds stations despite a typo and keeps the query in the URL', async ({ page }) => {
  await page.goto('/search');
  await page.locator('#search-input').fill('curitba');
  await expect(page.locator('article').first()).toContainText(/Curitiba/i);
  await expect(page).toHaveURL(/q=curitba/);
});

test('combines filters from a shared link and removes them one by one', async ({ page }) => {
  await page.goto('/search?genre=jazz&country=BR');
  const heading = page.getByText(/^[\d.]+ rádios$/).first();
  await expect(heading).toHaveText(/^\d+ rádios$/);
  const both = Number.parseInt((await heading.innerText()).replace(/\D/g, ''), 10);
  await page.getByRole('button', { name: /Remover.*Brasil/i }).click();
  await expect(page).not.toHaveURL(/country/);
  await expect
    .poll(async () => Number.parseInt((await heading.innerText()).replace(/\D/g, ''), 10))
    .toBeGreaterThan(both);
});

test('picks a city from the suggestions with the keyboard', async ({ page }) => {
  await page.goto('/search');
  const input = page.locator('#search-input');
  await input.fill('lisb');
  await expect(page.getByRole('option').first()).toContainText('Lisboa');
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(page).toHaveURL(/place=pt-/);
  await expect(page.locator('article').first()).toContainText('Lisboa');
});
