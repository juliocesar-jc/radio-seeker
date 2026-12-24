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

interface Options {
  timeout?: number;
  retries?: number;
  /** Throws when the body is not what was asked for: it is then tried again and never cached. */
  check?: (body: string) => void;
}

export async function getText(
  url: string,
  { timeout = 90_000, retries = 2, check }: Options = {},
): Promise<string> {
  const cached = await readCache(url);
  if (cached) return cached;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json, */*;q=0.5' },
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.text();
      check?.(body);
      await mkdir(CACHE, { recursive: true });
      await writeFile(cachePath(url), body);
      return body;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
    }
  }
  throw new Error(`Failed to fetch ${url}`, { cause: lastError });
}

export const getJson = async <T>(url: string, options: Options = {}): Promise<T> =>
  JSON.parse(await getText(url, { ...options, check: JSON.parse })) as T;

const asText = (response: Response) => response.text();

/** For what must not come from the local cache. */
export function getFresh(url: string): Promise<string>;
export function getFresh<T>(url: string, read: (response: Response) => Promise<T>): Promise<T>;
export async function getFresh(
  url: string,
  read: (response: Response) => Promise<unknown> = asText,
) {
  let problem: unknown;
  for (let tries = 0; tries < 3; tries++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(40_000),
      });
      if (response.ok) return await read(response);
      problem = new Error(`HTTP ${response.status}: ${url}`);
      if (response.status === 404) break;
    } catch (error) {
      problem = error;
    }
    // A server that is asked too much needs a moment.
    if (tries < 2) await new Promise((resolve) => setTimeout(resolve, 1500 * (tries + 1)));
  }
  throw problem;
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
