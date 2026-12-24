import { expect, test } from './fixtures';

test('the planet is also a list, for a keyboard or a screen reader', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Lista de lugares' }).click();
  const list = page.getByRole('dialog', { name: 'Lista de lugares' });
  await list.getByRole('textbox').fill('curit');
  await list
    .getByRole('button', { name: /Curitiba/ })
    .first()
    .click();
  await expect(list).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Curitiba' })).toBeVisible();
});

test('a search can be saved, and the last ones come back', async ({ page }) => {
  await page.goto('/search?genre=jazz&country=BR');
  await page.getByRole('button', { name: 'Salvar busca' }).click();
  await expect(page.getByRole('button', { name: 'Remover busca salva' })).toBeVisible();
  await page.goto('/search?q=lisboa');
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  await page.waitForTimeout(3000);
  await page.goto('/search');
  await expect(page.getByRole('button', { name: '“lisboa”' })).toBeVisible();
  await page.getByRole('button', { name: 'Jazz, Brasil' }).click();
  await expect(page).toHaveURL(/genre=jazz/);
  await expect(page).toHaveURL(/country=BR/);
});

test.describe('first visit', () => {
  test.use({ firstVisit: true });
  test('a short guide shows the way and leaves for good', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Arraste para girar o planeta')).toBeVisible({ timeout: 20_000 });
    const size = page.viewportSize() ?? { width: 0, height: 0 };
    await page.mouse.move(size.width / 2, size.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(size.width / 2 + 120, size.height * 0.4, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByText(/Toque em uma luz/)).toBeVisible();
    await page.getByRole('button', { name: 'Pular' }).click();
    await expect(page.getByText(/Toque em uma luz/)).toBeHidden();
    await page.reload();
    await expect(page.getByText(/ao vivo/).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Arraste para girar o planeta')).toBeHidden();
  });
});

test('what can be touched is big enough for a finger', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a mouse is more precise');
  for (const path of ['/search?genre=jazz', '/library', '/discover', '/city/br-curitiba']) {
    await page.goto(path);
    await page.waitForTimeout(1500);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, [role=slider], nav a')]
        .filter((e) => e.checkVisibility() && !e.closest('[aria-hidden=true]'))
        .map((e) => ({ e, box: e.getBoundingClientRect() }))
        // Links inside a sentence are as tall as the sentence.
        .filter(({ e, box }) => box.width > 0 && box.height < 40 && !e.closest('p'))
        .map(({ e, box }) => `${e.ariaLabel ?? e.textContent} ${Math.round(box.height)}`),
    );
    expect(small, path).toEqual([]);
  }
});
