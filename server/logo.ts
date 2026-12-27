import sharp from 'sharp';
import { httpUrl } from '@/catalog/urls';

const TIMEOUT = 2500;
const MAX_BYTES = 3_000_000;
const MAX_HOPS = 3;
/** Never drawings: what a stranger's file could ask the tool to do stays out of here. */
const FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'avif', 'heif']);
/** The same limits the app has: smaller is a favicon, and below the second it becomes a badge. */
const MIN_SIDE = 56;
const MIN_WHOLE = 220;

export interface Logo {
  src: string;
  badge: boolean;
}

/** Each address on the way has to be a public one, not only the first. */
async function download(address: string): Promise<Buffer | null> {
  const signal = AbortSignal.timeout(TIMEOUT);
  let url = httpUrl(address);
  for (let hop = 0; url && hop <= MAX_HOPS; hop++) {
    const response = await fetch(url, { signal, redirect: 'manual' });
    const next = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && next) {
      await response.body?.cancel();
      url = httpUrl(new URL(next, url).href);
      continue;
    }
    if (!response.ok || !response.body) return null;
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of response.body) {
      size += part.length;
      if (size > MAX_BYTES) return null;
      parts.push(part);
    }
    return Buffer.concat(parts);
  }
  return null;
}

const open = (file: Buffer) => sharp(file, { limitInputPixels: 5000 * 5000 });

async function measure(file: Buffer): Promise<number> {
  const { width = 0, height = 0, format } = await open(file).metadata();
  return FORMATS.has(format ?? '') ? Math.min(width, height) : 0;
}

/** The logo as it is, for the poster made in the browser: some servers do not let it be copied. */
export async function copyLogo(address: string, side: number): Promise<Buffer | null> {
  try {
    const file = await download(address);
    if (!file || (await measure(file)) < MIN_SIDE) return null;
    return await open(file)
      .resize(side, side, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#fff' })
      .jpeg({ quality: 90 })
      .toBuffer();
  } catch {
    return null;
  }
}

/** Null whenever there is nothing good to show: the station's own drawing takes the place. */
export async function fetchLogo(address: string, side: number): Promise<Logo | null> {
  if (!address) return null;
  try {
    const file = await download(address);
    if (!file) return null;
    const smallest = await measure(file);
    if (smallest < MIN_SIDE) return null;
    const picture = await open(file)
      .resize(side, side, { fit: 'contain', background: '#fff' })
      .flatten({ background: '#fff' })
      .jpeg({ quality: 90 })
      .toBuffer();
    return {
      src: `data:image/jpeg;base64,${picture.toString('base64')}`,
      badge: smallest < MIN_WHOLE,
    };
  } catch {
    return null;
  }
}
