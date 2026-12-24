import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

async function openPlayer(page: Page) {
  await page.goto('/discover');
  await page.locator('article').nth(1).getByRole('button').first().click();
  await page.getByRole('button', { name: /Abrir tela de reprodução:/ }).click();
  const player = page.locator('[data-player]');
  await expect(player).toBeVisible();
  // Its way up has to end before it can be measured.
  await expect.poll(async () => (await player.boundingBox())?.y).toBe(0);
  return player;
}

test('the player is a drawer: pulled down it closes, and no text gets selected', async ({
  page,
}) => {
  const player = await openPlayer(page);
  await expect(player.locator('.grip')).toBeVisible();
  const title = await player.locator('h2.wide').boundingBox();
  if (!title) throw new Error('no title');
  const [x, y] = [title.x + title.width / 2, title.y + title.height / 2];

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 30, y + 60, { steps: 6 });
  expect(await page.evaluate(() => String(getSelection()))).toBe('');
  await page.waitForTimeout(200);
  await page.mouse.up();
  // Not far enough: it goes back up.
  await expect.poll(async () => (await player.boundingBox())?.y).toBe(0);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 170, { steps: 6 });
  await page.mouse.up();
  await expect(player).toBeHidden();
});

test('a running timer shows the time left, ticking', async ({ page }) => {
  const player = await openPlayer(page);
  await player.getByRole('button', { name: /dormir/i }).click();
  await page.getByRole('menuitem', { name: '30 min' }).click();
  const timer = player.getByRole('button', { name: 'Para em 30 min' });
  await expect(timer).toContainText(/29:5\d/);
  await player.getByRole('button', { name: 'Fechar tela de reprodução' }).click();
  await expect(page.getByRole('region', { name: 'Player' }).getByText(/29:5\d/)).toBeVisible();
});

test('the alarm leaves the cover where it is', async ({ page }) => {
  const player = await openPlayer(page);
  const dock = page.locator('[data-now-art]');
  // While the player is open, the cover of the dock flies with the one of the player.
  const before = await dock.boundingBox();
  for (const action of ['Ligar despertador', 'Desligar despertador']) {
    await player.getByRole('button', { name: /dormir/i }).click();
    await page.getByRole('menuitem').last().click();
    await page.getByRole('button', { name: action }).click();
    await expect(page.getByRole('button', { name: action })).toBeHidden();
    await page.waitForTimeout(300);
    expect(await dock.boundingBox()).toEqual(before);
  }
});

test('the dock stays put when leaving a page that was scrolled', async ({ page }) => {
  await page.goto('/discover');
  await expect(page.locator('article').first()).toBeVisible();
  await page.mouse.move(600, 300);
  await page.evaluate(() => scrollTo(0, 400));
  const dock = page.locator('[data-console] > .glass').first();
  const before = (await dock.boundingBox())?.y;
  await page.evaluate(() => {
    const seen: number[] = [];
    Object.assign(window, { seen });
    const look = () => {
      const bar = document.querySelector('[data-console] > .glass');
      if (bar) seen.push(bar.getBoundingClientRect().y);
      requestAnimationFrame(look);
    };
    look();
  });
  await page.getByRole('navigation').getByRole('link', { name: 'Biblioteca' }).click();
  await expect(page).toHaveURL(/library/);
  await page.waitForTimeout(500);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(Math.max(...seen.map((y) => Math.abs(y - (before ?? 0))))).toBeLessThan(2);
});

test('pulled up from the dock, the player follows the finger', async ({ page }) => {
  await page.goto('/discover');
  await page.locator('article').nth(1).getByRole('button').first().click();
  const card = page.getByRole('button', { name: /Abrir tela de reprodução:/ });
  const player = page.locator('[data-player]');
  const box = await card.boundingBox();
  if (!box) throw new Error('no card');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const top = async () => (await player.boundingBox())?.y ?? Number.NaN;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 90, { steps: 6 });
  // Half way out, right under the finger, and it goes back down with it.
  await expect.poll(top).toBeLessThan(y - 70);
  expect(await top()).toBeGreaterThan(y - 110);
  await page.mouse.move(x, y - 50, { steps: 4 });
  await expect.poll(top).toBeGreaterThan(y - 60);
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(player).toBeHidden();

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 260, { steps: 8 });
  await expect.poll(top).toBeLessThan(y - 240);
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect.poll(top).toBe(0);
  // Like any other time it is opened, Back puts it away.
  await page.goBack();
  await expect(player).toBeHidden();
  await expect(page).toHaveURL(/discover/);

  await card.click();
  await expect.poll(top).toBe(0);
});

test('a real finger pulls the player up, and sideways still changes the station', async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch, 'needs a touch screen');
  await page.goto('/discover');
  await page.locator('article').nth(1).getByRole('button').first().click();
  const card = page.getByRole('button', { name: /Abrir tela de reprodução:/ });
  const player = page.locator('[data-player]');
  const box = await card.boundingBox();
  if (!box) throw new Error('no card');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const screen = await page.context().newCDPSession(page);
  const touch = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: { x: number; y: number }[],
  ) => screen.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const swipe = async (dx: number, dy: number) => {
    await touch('touchStart', [{ x, y }]);
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }]);
      await page.waitForTimeout(16);
    }
  };

  await swipe(0, -240);
  const top = async () => (await player.boundingBox())?.y ?? Number.NaN;
  await expect.poll(top).toBeLessThan(y - 220);
  expect(await top()).toBeGreaterThan(y - 270);
  await touch('touchEnd', []);
  await expect.poll(top).toBe(0);
  await page.goBack();
  await expect(player).toBeHidden();

  const before = await card.getAttribute('aria-label');
  await swipe(-150, 0);
  await touch('touchEnd', []);
  await expect(card).not.toHaveAttribute('aria-label', before ?? '');
  await expect(player).toBeHidden();
});
