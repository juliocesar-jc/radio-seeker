import type { BrowserContext, WebSocketRoute } from '@playwright/test';
import { expect, prepare, test } from './fixtures';

/** A relay that lives in the test: it only passes on what somebody subscribed to. */
async function relay(context: BrowserContext) {
  const listening = new Map<WebSocketRoute, Map<string, Record<string, unknown>>>();
  await context.routeWebSocket(/^wss:/, (socket) => {
    const topics = new Map<string, Record<string, unknown>>();
    listening.set(socket, topics);
    socket.onClose(() => listening.delete(socket));
    socket.onMessage((text) => {
      const [kind, second, filter] = JSON.parse(String(text));
      if (kind === 'REQ') {
        topics.set(second, filter);
        socket.send(JSON.stringify(['EOSE', second]));
      }
      if (kind === 'CLOSE') topics.delete(second);
      if (kind !== 'EVENT') return;
      socket.send(JSON.stringify(['OK', second.id, true, '']));
      for (const [other, asked] of listening) {
        // Each relay only knows its own listeners.
        if (other.url() !== socket.url()) continue;
        for (const [id, { '#x': wanted }] of asked) {
          const [, topic] = second.tags.find(([name]: string[]) => name === 'x') ?? [];
          if ((wanted as string[] | undefined)?.includes(topic))
            other.send(JSON.stringify(['EVENT', id, second]));
        }
      }
    });
  });
}

test('two browsers listen to the same station', async ({ page, context, isMobile }) => {
  await relay(context);
  await page.goto('/search?q=jazz');
  await page.locator('article button').first().click();
  if (isMobile) await page.getByRole('button', { name: /Abrir tela de reprodução:/ }).click();
  await page.getByRole('button', { name: 'Ouvir junto' }).last().click();
  await page.getByRole('button', { name: 'Abrir sala' }).click();
  const panel = page.getByRole('dialog', { name: 'Ouvir junto' });
  await expect(panel.getByText('Só você por enquanto')).toBeVisible();
  await page.evaluate(() => {
    const keep = async (text: string) => void Object.assign(window, { link: text });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: keep } });
    Object.defineProperty(navigator, 'share', { value: undefined });
  });
  await panel.getByRole('button', { name: 'Convidar' }).click();
  const link = await page.evaluate(() => (window as unknown as { link: string }).link);

  const guest = await context.newPage();
  await prepare(guest);
  await guest.goto(link);
  // Nothing connects before the guest agrees.
  await expect(guest.getByText(/pode descobrir seu IP/)).toBeVisible();
  await guest.getByRole('button', { name: 'Entrar na sala' }).click();
  await expect(guest.getByText('2 pessoas ouvindo')).toBeVisible({ timeout: 15_000 });
  await expect(panel.getByText('2 pessoas ouvindo')).toBeVisible();
  const dock = (p: typeof page) => p.locator('[data-console]').first();
  const first = await panel.locator('p').first().innerText();
  await expect(dock(guest)).toContainText(first);

  await guest.getByRole('button', { name: 'Que som!' }).click();
  await expect(page.locator('.thrown')).toHaveCount(1);

  // The guest turns the dial from another page, and the other one hears it.
  await guest.locator('a[href="/search"]').click();
  await guest.locator('article button').nth(4).click();
  await expect(panel.locator('p').first()).not.toHaveText(first);
  await expect(dock(page)).toContainText(await panel.locator('p').first().innerText());

  await guest.close();
  await expect(panel.getByText('Só você por enquanto')).toBeVisible({ timeout: 15_000 });
});

test('an invitation cut in half says so', async ({ page }) => {
  await page.goto('/together#abc');
  await expect(page.getByText('Este convite está incompleto')).toBeVisible();
});
