import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const at = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).search;
const STATION = /^\/station\/[^/]+$/;
const player = (page: Page) => page.getByRole('dialog', { name: 'Tocando agora' });
const open = async (page: Page) => {
  await page.getByRole('button', { name: /Abrir tela de reprodução:/ }).click();
  await expect(player(page)).toBeVisible();
  await expect.poll(() => at(page)).toMatch(STATION);
};
/** Discover, then a search with something playing. */
async function search(page: Page) {
  await page.goto('/discover');
  await page.getByRole('navigation').getByRole('link', { name: 'Buscar' }).click();
  await page.getByRole('combobox').or(page.getByRole('searchbox')).first().fill('jazz');
  await expect.poll(() => at(page)).toBe('/search?q=jazz');
  await page.locator('article button').first().click();
}

test('the open player shows the address of its station, and gives the old one back', async ({
  page,
}) => {
  await search(page);
  const field = await page.locator('main input').first().elementHandle();
  await open(page);
  const first = at(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => at(page)).not.toBe(first);
  expect(at(page)).toMatch(STATION);

  // Something on top keeps it, and so does what comes after.
  await player(page).getByRole('button', { name: 'Compartilhar' }).click();
  await expect(page.getByRole('dialog', { name: 'Leve esta rádio com você' })).toBeVisible();
  expect(at(page)).toMatch(STATION);
  await page.keyboard.press('Escape');
  await expect(player(page)).toBeVisible();
  expect(at(page)).toMatch(STATION);

  await page.keyboard.press('Escape');
  await expect(player(page)).toBeHidden();
  await expect.poll(() => at(page)).toBe('/search?q=jazz');
  // The same page all along, not one opened again.
  expect(await field?.evaluate((e) => e.isConnected)).toBe(true);
  await page.goBack();
  await expect.poll(() => at(page)).toBe('/discover');
});

test('whatever opens over the player leaves the page under it alone', async ({ page }) => {
  await search(page);
  const field = await page.locator('main input').first().elementHandle();
  await open(page);
  const address = at(page);
  for (const [key, leave] of [
    ['z', () => page.goBack()],
    ['b', () => page.goBack()],
    ['z', () => page.keyboard.press('Escape')],
  ] as const) {
    // The keys wait for the one before to be gone.
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.keyboard.press(key);
    await expect.poll(() => page.evaluate(() => history.state.seekerOverlay)).toBe(2);
    expect(at(page)).toBe(address);
    await leave();
    await expect.poll(() => page.evaluate(() => history.state.seekerOverlay)).toBe(1);
    await expect(player(page)).toBeVisible();
    await page.waitForTimeout(300);
    expect(at(page)).toBe(address);
    expect(await field?.evaluate((e) => e.isConnected)).toBe(true);
  }
  await page.goBack();
  await expect(player(page)).toBeHidden();
  expect(at(page)).toBe('/search?q=jazz');
  expect(await field?.evaluate((e) => e.isConnected)).toBe(true);
});

test('Back closes the player, and Forward does not leave the page', async ({ page }) => {
  await search(page);
  await open(page);
  await page.goBack();
  await expect(player(page)).toBeHidden();
  await expect.poll(() => at(page)).toBe('/search?q=jazz');
  await page.goForward();
  await page.waitForTimeout(600);
  expect(at(page)).toBe('/search?q=jazz');
  await expect(page.locator('article').first()).toBeVisible();
  // And it opens and closes as before.
  await open(page);
  await page.keyboard.press('Escape');
  await expect.poll(() => at(page)).toBe('/search?q=jazz');
  await expect(page.locator('article').first()).toBeVisible();
});

test('the address copied from the player opens the station', async ({ page, context }) => {
  await search(page);
  await open(page);
  const name = await player(page).locator('h2.wide').innerText();
  const guest = await context.newPage();
  await guest.goto(page.url());
  await expect(guest.getByRole('heading', { level: 1 })).toHaveText(name);
  await guest.close();

  // Reloading does what the address says, and Back is still the search.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await open(page);
  await page.keyboard.press('Escape');
  await expect(player(page)).toBeHidden();
  await page.waitForTimeout(400);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  expect(at(page)).toMatch(STATION);
  await page.goBack();
  await expect.poll(() => at(page)).toBe('/search?q=jazz');
});

test('the page about the station takes the place of the player', async ({ page }) => {
  await search(page);
  await open(page);
  await player(page)
    .getByRole('button', { name: /Sobre|Detalhes|Página/ })
    .click();
  await expect(player(page)).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(at(page)).toMatch(STATION);
  await page.goBack();
  await expect.poll(() => at(page)).toBe('/search?q=jazz');
});

test('the globe is not drawn again because of the player', async ({ page }) => {
  await page.goto('/discover');
  await page.locator('article button').first().click();
  await page.getByRole('navigation').getByRole('link', { name: 'Globo' }).click();
  const canvas = page.locator('canvas.maplibregl-canvas');
  await expect(canvas).toBeVisible();
  const before = await canvas.elementHandle();
  await open(page);
  await page.keyboard.press('Escape');
  await expect.poll(() => new URL(page.url()).pathname).toBe('/');
  expect(await before?.evaluate((e) => e.isConnected)).toBe(true);
});
