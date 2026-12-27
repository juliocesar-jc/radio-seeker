import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const notice = (page: Page) => page.locator('.note');
const box = async (page: Page, selector: string) => {
  const found = await page.locator(selector).first().boundingBox();
  if (!found) throw new Error(`no ${selector}`);
  return found;
};

async function listen(page: Page) {
  await page.goto('/discover');
  await page.locator('article').nth(1).getByRole('button').first().click();
  await expect(page.locator('.dock-shell').getByRole('button', { name: 'Pausar' })).toBeVisible();
}

async function removeFavorite(page: Page) {
  const heart = page.locator('.dock-shell').getByRole('button', { name: /favoritas/ });
  await heart.click();
  await heart.click();
  await expect(notice(page)).toContainText('Saiu das favoritas');
}

test('a notice comes out of the dock, small, and never past its sides', async ({ page }) => {
  await listen(page);
  await removeFavorite(page);
  await expect(page.locator('.note-box')).toHaveAttribute('data-how', 'tab');
  const dock = await box(page, '.dock-shell [data-console]');
  await expect
    .poll(async () => {
      const { y, height } = await box(page, '.note');
      return Math.abs(y + height - dock.y);
    })
    .toBeLessThan(2);
  const tab = await box(page, '.note');
  expect(tab.height).toBeLessThan(50);
  expect(tab.x).toBeGreaterThan(dock.x + 40);
  expect(tab.x + tab.width).toBeLessThan(dock.x + dock.width - 40);
});

test('it leaves with the X, with Escape, pulled away, or by itself', async ({ page }) => {
  await listen(page);
  await removeFavorite(page);
  await notice(page).getByRole('button', { name: 'Dispensar' }).click();
  await expect(notice(page)).toHaveCount(0);

  await removeFavorite(page);
  await page.keyboard.press('Escape');
  await expect(notice(page)).toHaveCount(0);

  await removeFavorite(page);
  await page.waitForTimeout(500);
  const { x, y, height } = await box(page, '.note p');
  await page.mouse.move(x + 10, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(notice(page)).toHaveCount(0);

  await removeFavorite(page);
  await page.mouse.move(5, 200);
  // By its text: after a while listening, the notice of a stamp may take its place.
  await expect(notice(page).getByText('Saiu das favoritas')).toHaveCount(0, { timeout: 9000 });
});

test('a notice that comes with the page is not behind the dock', async ({ page }) => {
  await listen(page);
  await page
    .locator('.dock-shell')
    .getByRole('button', { name: /Abrir tela/ })
    .first()
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /dormir/i })
    .click();
  await page.getByRole('menuitem', { name: 'Acordar com esta rádio' }).click();
  await page.getByRole('button', { name: 'Ligar despertador' }).click();
  await page.goto('/discover');
  await expect(notice(page)).toContainText('Despertador das');
  await expect
    .poll(async () => {
      const dock = await box(page, '.dock-shell [data-console]');
      const { y, height } = await box(page, '.note');
      return Math.abs(y + height - dock.y);
    })
    .toBeLessThan(2);
});

test('it waits while the pointer is on it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'there is no pointer to rest');
  await listen(page);
  await removeFavorite(page);
  await notice(page).locator('p').hover();
  await page.waitForTimeout(8000);
  await expect(notice(page)).toBeVisible();
  await page.mouse.move(5, 200);
  await expect(notice(page)).toHaveCount(0, { timeout: 9000 });
});

test('with the player open it goes to the top, and undoes from there', async ({ page }) => {
  await listen(page);
  await page.getByRole('button', { name: /Abrir tela de reprodução:/ }).click();
  const player = page.getByRole('dialog', { name: 'Tocando agora' });
  const heart = player.getByRole('button', { name: /favoritas/ });
  await heart.click();
  await heart.click();
  await expect(page.locator('.note-box')).toHaveAttribute('data-how', 'top');
  await notice(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await expect(player).toBeVisible();
});

test('a silent station says so until something is done about it', async ({ page }) => {
  await listen(page);
  await page.route('**/*', (route) =>
    route.request().resourceType() === 'media' ? route.abort() : route.fallback(),
  );
  await page.locator('article').nth(2).getByRole('button').first().click();
  await expect(notice(page)).toContainText('Fora do ar', { timeout: 20_000 });
  await page.waitForTimeout(8000);
  await expect(notice(page)).toBeVisible();
  // Put away, it stays written on the line of the station.
  await notice(page).getByRole('button', { name: 'Dispensar' }).click();
  await expect(notice(page)).toHaveCount(0);
  await expect(page.locator('.dock-shell').getByText('Fora do ar')).toBeVisible();
});

test('a new stamp becomes a flag on the library until someone looks', async ({ page }) => {
  test.setTimeout(60_000);
  await listen(page);
  await page.mouse.move(5, 200);
  await expect(notice(page)).toContainText('Carimbo novo', { timeout: 30_000 });
  await expect(page.locator('[data-fresh-stamp]')).toHaveCount(0);
  await expect(notice(page)).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator('a[href="/library"] [data-fresh-stamp]')).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Biblioteca' }).click();
  await expect(page.locator('[data-fresh-stamp]')).toHaveCount(0);
});

test('the name and the origin of a station stay close', async ({ page }) => {
  await listen(page);
  const button = page
    .locator('.dock-shell')
    .getByRole('button', { name: /Abrir tela/ })
    .first();
  const gap = await button.evaluate((element) => {
    const name = element.querySelector('.tuning')?.getBoundingClientRect();
    const line = element.querySelector('.tuning')?.nextElementSibling?.getBoundingClientRect();
    return name && line ? line.top - name.bottom : 99;
  });
  expect(gap).toBeLessThan(4);
});
