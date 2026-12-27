import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const song = { type: 'song', title: 'Aquarela', artist: { name: 'Toquinho' } };

async function playSong(page: Page, json: object = song) {
  await page.route('https://api.laut.fm/**', (route) =>
    route.fulfill({ json, headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.goto('/search?source=lautfm');
  await page.locator('article button').first().click();
}

const openPlayer = (page: Page) =>
  page.getByRole('button', { name: /Abrir tela de reprodução:/ }).click();

test('makes a poster of the station and saves it', async ({ page }) => {
  await playSong(page);
  await openPlayer(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Compartilhar' }).click();
  const share = page.getByRole('dialog', { name: 'Leve esta rádio com você' });
  await expect(share.locator('canvas')).toBeVisible();
  for (const [format, width, height] of [
    ['Story', 1080, 1920],
    ['Paisagem', 1200, 630],
  ] as const) {
    await share.getByText(format).click();
    const saving = page.waitForEvent('download');
    await share.getByRole('button', { name: 'Baixar imagem' }).click();
    const file = await saving;
    expect(file.suggestedFilename()).toMatch(/^radio-seeker-.+\.png$/);
    const png = await readFile(await file.path());
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height]);
    // A blank picture would compress to almost nothing.
    expect(png.length).toBeGreaterThan(20_000);
  }
  // Back closes only what is on top.
  await page.goBack();
  await expect(share).toBeHidden();
  await expect(page.getByRole('dialog').getByText('Ao vivo')).toBeVisible();
});

test('a cover that cannot be copied still gets into the poster', async ({ page }) => {
  // The server of the logo refuses, as every outside address does here. The site has its own copy.
  await page.route('**/og/logo/*.jpg', async (route) => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#00f"/></svg>';
    await route.fulfill({ body: svg, contentType: 'image/svg+xml' });
  });
  await playSong(page);
  await openPlayer(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Compartilhar' }).click();
  const poster = page.locator('canvas[role=img]');
  await expect(poster).toBeVisible();
  const middle = await poster.evaluate((canvas) =>
    Array.from(
      (canvas as HTMLCanvasElement).getContext('2d')?.getImageData(394, 830, 1, 1).data ?? [],
    ),
  );
  expect(middle).toEqual([0, 0, 255, 255]);
});

test('focus mode hides the controls and brings them back', async ({ page, isMobile }) => {
  await playSong(page);
  if (isMobile) {
    await openPlayer(page);
    await page.getByRole('button', { name: 'Telas e movimento' }).click();
    await page.getByRole('menuitem', { name: 'Modo foco' }).click();
  } else await page.keyboard.press('z');
  const room = page.getByRole('dialog', { name: 'Modo foco' });
  await expect(room.getByText('Toquinho · Aquarela')).toBeVisible();
  const bounds = await room.getByText(/^\d\d:\d\d$/).boundingBox();
  expect(bounds?.x).toBeGreaterThanOrEqual(0);
  expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(
    page.viewportSize()?.width ?? 0,
  );
  const controls = room.getByRole('button', { name: 'Pausar' }).locator('..');
  await expect(controls).toHaveCSS('opacity', '0', { timeout: 8000 });
  await page.mouse.move(100, 100);
  await page.mouse.move(120, 140);
  await expect(controls).toHaveCSS('opacity', '1');
  await room.getByRole('button', { name: 'Sair do modo foco' }).click();
  await expect(room).toBeHidden();
});

test('writes songs down and keeps the ones chosen', async ({ page }) => {
  await playSong(page);
  await expect(page.getByText('Toquinho', { exact: false }).first()).toBeVisible();
  await page.goto('/library');
  await page.getByText('Músicas').click();
  const row = page.getByRole('listitem').filter({ hasText: 'Aquarela' });
  await expect(row).toHaveCount(1);
  await row.getByRole('button', { name: 'Guardar música' }).click();
  await page.reload();
  await page.getByText('Músicas').click();
  await expect(row.getByRole('button', { name: 'Não guardar mais' })).toBeVisible();
});

test('a station that answers nonsense does not break the page', async ({ page }) => {
  await playSong(page, { type: 'song', title: { html: '<img src=x>' }, artist: { name: ['x'] } });
  await openPlayer(page);
  await expect(page.getByRole('dialog').getByText('Ao vivo')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Pausar' })).toBeVisible();
});

test('carries the library to another browser in a file', async ({ page, browser }) => {
  await page.goto('/search?q=jazz');
  await page.getByRole('button', { name: 'Adicionar às favoritas' }).first().click();
  await page.goto('/library');
  const name = (await page.locator('article h3, article a').first().innerText()).trim();
  await page.getByRole('button', { name: 'Backup e exportação' }).click();
  const saving = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Baixar backup' }).click();
  const path = await (await saving).path();

  const other = await (await browser.newContext()).newPage();
  await other.goto('/library');
  const input = other.locator('input[type=file]');
  await input.setInputFiles({
    name: 'x.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await expect(other.getByText('Este arquivo não é um backup do Radio Seeker.')).toBeVisible();
  await input.setInputFiles(path);
  await expect(other.locator('article').first()).toContainText(name);
  await other.context().close();
});

test('sets the alarm and turns it off', async ({ page }) => {
  await playSong(page);
  await openPlayer(page);
  const timer = page.getByRole('dialog').getByRole('button', { name: /dormir/i });
  await timer.click();
  await page.getByRole('menuitem', { name: 'Acordar com esta rádio' }).click();
  await page.getByLabel('Hora de acordar').fill('06:45');
  await page.getByRole('button', { name: 'Ligar despertador' }).click();
  await timer.click();
  await page.getByRole('menuitem', { name: 'Despertador às 06:45' }).click();
  await page.getByRole('button', { name: 'Desligar despertador' }).click();
  await timer.click();
  await expect(page.getByRole('menuitem', { name: 'Acordar com esta rádio' })).toBeVisible();
});

test('follows the sunrise until told to stop', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Viagens guiadas' }).click();
  await page.getByRole('menuitem', { name: 'Seguir o nascer do sol' }).click();
  await expect(page.getByText(/O sol está nascendo em /)).toBeVisible();
  await page.getByRole('button', { name: 'Parar a viagem' }).first().click();
  await expect(page.getByText(/O sol está nascendo em /)).toBeHidden();
});

for (const [name, width, height] of [
  ['small', 320, 568],
  ['lying down', 844, 390],
] as const) {
  test(`focus mode fits a phone, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await playSong(page);
    await page.keyboard.press('z');
    const room = page.getByRole('dialog', { name: 'Modo foco' });
    await expect(room.getByText('Toquinho · Aquarela')).toBeVisible();
    await page.mouse.move(50, 50);
    const boxes = [];
    for (const piece of [...(await room.getByRole('button').all()), room.locator('h2.wide')].slice(
      1,
    )) {
      const box = await piece.boundingBox();
      if (!box) continue;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      boxes.push(box);
    }
    expect(boxes.length).toBeGreaterThan(3);
  });
}

test('keeps the heart on the artwork and dialogs on top of each other', async ({ page }) => {
  await page.goto('/discover');
  const card = page.locator('article').first();
  await expect(card).toBeVisible();
  const art = await card.getByRole('button', { name: /^Tocar / }).boundingBox();
  const heart = await card.getByRole('button', { name: /favoritas/ }).boundingBox();
  if (!art || !heart) throw new Error('Not on screen');
  expect(heart.x).toBeGreaterThan(art.x + art.width / 2);
  expect(heart.y).toBeGreaterThanOrEqual(art.y);
  expect(heart.y + heart.height).toBeLessThan(art.y + art.height / 2);

  await card.getByRole('button', { name: /^Tocar / }).click();
  await openPlayer(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Compartilhar' }).click();
  await expect(page.getByRole('dialog', { name: 'Leve esta rádio com você' })).toBeVisible();
  await page.keyboard.press('z');
  await expect(page.getByRole('dialog', { name: 'Modo foco' })).toHaveCount(0);
});

test('the alarm survives a reload and is heard with the player muted', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T06:40:00-03:00') });
  await playSong(page);
  await openPlayer(page);
  const player = page.getByRole('dialog', { name: 'Tocando agora' });
  await page.keyboard.press('m');
  const timer = player.getByRole('button', { name: /dormir/i });
  await timer.click();
  await page.getByRole('menuitem', { name: 'Acordar com esta rádio' }).click();
  await page.getByLabel('Hora de acordar').fill('06:45');
  await page.getByRole('button', { name: 'Ligar despertador' }).click();
  await expect(page.getByText('O despertador toca às 06:45.')).toBeVisible();
  await expect(timer).toContainText('06:45');

  await page.reload();
  await expect(page.getByText(/Seu despertador das 06:45 continua ligado/)).toBeVisible();
  await page.getByRole('button', { name: 'Certo' }).click();
  await openPlayer(page);
  await expect(player.getByText('Pausada')).toBeVisible();
  // Not much more: left alone, the player goes to stand-by.
  await page.clock.runFor(5 * 60_000 + 10_000);
  await expect(player.getByText('Ao vivo')).toBeVisible();
  await expect(timer).not.toContainText('06:45');
  const kept = await page.evaluate(() => [
    localStorage.getItem('seeker:alarm'),
    JSON.parse(localStorage.getItem('seeker:player') ?? '{}').state.muted,
  ]);
  expect(kept).toEqual([null, false]);
});

test('space pauses and the arrows tune as soon as the player opens', async ({ page }) => {
  await playSong(page);
  await openPlayer(page);
  const player = page.getByRole('dialog', { name: 'Tocando agora' });
  const name = player.locator('.tuning-name');
  const first = await name.innerText();
  await page.keyboard.press('Space');
  await expect(player.getByText('Pausada')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(player.getByText('Ao vivo')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(name).not.toHaveText(first);
  await player.getByRole('button', { name: 'Compartilhar' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(name).toHaveText(first);
});

test('the notice about a silent station leaves with it', async ({ page }) => {
  await playSong(page);
  await openPlayer(page);
  let silent = true;
  await page.route('**/*', (route) =>
    silent && route.request().resourceType() === 'media' ? route.abort() : route.fallback(),
  );
  const notice = page.getByRole('button', { name: 'Tentar de novo' });
  await page.keyboard.press('ArrowRight');
  await expect(notice).toBeVisible({ timeout: 20_000 });
  silent = false;
  await page.keyboard.press('ArrowRight');
  await expect(notice).toHaveCount(0, { timeout: 2000 });
});

test('a travel poster takes the globe on its trip', async ({ page }) => {
  await page.goto('/discover');
  await page.getByRole('button', { name: 'Jazz pelo mundo' }).click();
  const bar = page.getByText(/^Jazz pelo mundo: /);
  await expect(bar).toBeVisible({ timeout: 15_000 });
  const first = await bar.innerText();
  await page.getByRole('button', { name: 'Próxima cidade' }).click();
  await expect(bar).not.toHaveText(first);
  await page.getByRole('button', { name: 'Parar a viagem' }).click();
  await expect(bar).toHaveCount(0);
});

test('an alarm that repeats is still there tomorrow', async ({ page }) => {
  await playSong(page);
  await openPlayer(page);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /dormir/i })
    .click();
  await page.getByRole('menuitem', { name: 'Acordar com esta rádio' }).click();
  const dialog = page.getByRole('dialog').last();
  for (const day of ['segunda-feira', 'sexta-feira'])
    await dialog.getByRole('button', { name: day }).click();
  await dialog.getByRole('button', { name: 'Ligar despertador' }).click();
  // As if its hour had come while nobody was here.
  await page.evaluate(() => {
    const alarm = JSON.parse(localStorage.getItem('seeker:alarm') ?? '');
    localStorage.setItem('seeker:alarm', JSON.stringify({ ...alarm, at: 1000 }));
  });
  await page.reload();
  await expect(page.getByText(/Seu despertador das 07:00 continua ligado/)).toBeVisible();
});
