import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const USER_AGENT = 'radio-catalog-builder/1.0';

/** Local rebuilds reuse recent responses: faster for us, kinder to volunteer-run directories. */
const CACHE = fileURLToPath(new URL('../../node_modules/.cache/catalog/', import.meta.url));
const CACHE_TTL = process.env.CI ? 0 : 6 * 3_600_000;

const cachePath = (url: string) =>
  `${CACHE}${createHash('sha256').update(url).digest('hex').slice(0, 20)}.json`;

async function readCache(url: string): Promise<string | null> {
  try {
    const { mtimeMs } = await stat(cachePath(url));
    return Date.now() - mtimeMs < CACHE_TTL ? await readFile(cachePath(url), 'utf8') : null;
  } catch {
    return null;
  }
}

export async function getJson<T>(url: string, { timeout = 90_000, retries = 2 } = {}): Promise<T> {
  const cached = await readCache(url);
  if (cached) return JSON.parse(cached) as T;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.text();
      const data = JSON.parse(body) as T;
      await mkdir(CACHE, { recursive: true });
      await writeFile(cachePath(url), body);
      return data;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
    }
  }
  throw new Error(`Failed to fetch ${url}`, { cause: lastError });
}

/** Tries mirrors in order and returns the first success. */
export async function getJsonFromAny<T>(urls: string[]): Promise<T> {
  let lastError: unknown;
  for (const url of urls) {
    try {
      return await getJson<T>(url, { retries: 1 });
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}
