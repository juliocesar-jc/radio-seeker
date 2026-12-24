import { test as base, expect, type Page } from '@playwright/test';

/** Half a minute of silence, so tests never depend on a real station being on air. */
function silence(): Buffer {
  const rate = 8000;
  const samples = rate * 30;
  const wav = Buffer.alloc(44 + samples, 128);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + samples, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples, 40);
  return wav;
}

/** No test depends on the internet: stations play silence, and everything else is absent. */
export async function prepare(page: Page, firstVisit = false) {
  const body = silence();
  // The privacy note has a test of its own.
  if (!firstVisit) {
    await page.addInitScript(() => {
      if (localStorage.getItem('seeker:settings')) return;
      localStorage.setItem('seeker:settings', '{"state":{"informed":true},"version":1}');
    });
  }
  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    (route) => {
      const type = route.request().resourceType();
      // WebKit has no name of its own for sound.
      if (type === 'media' || type === 'other') {
        return route.fulfill({
          body,
          contentType: 'audio/wav',
          headers: { 'access-control-allow-origin': '*' },
        });
      }
      return route.abort();
    },
  );
}

export const test = base.extend<{ errors: string[]; firstVisit: boolean }>({
  firstVisit: [false, { option: true }],
  // Every test fails on an uncaught exception, whatever it was checking.
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', ({ message }) => {
        // A note of the browser about a late layout, not a failure.
        if (!message.startsWith('ResizeObserver loop')) errors.push(message);
      });
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
  page: async ({ page, firstVisit }, use) => {
    await prepare(page, firstVisit);
    await use(page);
  },
});

export { expect };
