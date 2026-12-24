/**
 * The `catalog` branch holds what the daily job made. Builds start from it: faster than asking every
 * directory again, and a directory that is down no longer stops a release.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { type CatalogManifest, FORMAT, SHARD_SIZE } from '../../src/catalog/format.ts';
import type { Health } from './health.ts';
import { getFresh } from './http.ts';

const HOME = 'https://raw.githubusercontent.com/juliocesar-jc/radio-seeker/catalog';
const MAX_AGE_DAYS = 3;
const AT_ONCE = 24;
export const BUCKETS = 256;

const orNull = async <T>(ask: Promise<string>): Promise<T | null> => {
  try {
    return JSON.parse(await ask) as T;
  } catch {
    return null;
  }
};

export const publishedManifest = () => orNull<CatalogManifest>(getFresh(`${HOME}/manifest.json`));
export const publishedHealth = () => orNull<Health>(getFresh(`${HOME}/health.json`));

/** Every file of a catalog, relative to its folder. */
export const filesOf = (total: number): string[] => [
  'head.json',
  'rest.json',
  ...Array.from({ length: Math.ceil(total / SHARD_SIZE) }, (_, i) => `d/${i}.json`),
  ...Array.from({ length: BUCKETS }, (_, i) => `i/${i}.json`),
];

/** Copies the published catalog to `folder`. False when there is none worth using. */
export async function copyPublished(folder: string): Promise<boolean> {
  const manifest = await publishedManifest();
  if (manifest?.format !== FORMAT) return false;
  const age = (Date.now() - Date.parse(manifest.generatedAt)) / 86_400_000;
  if (!(age < MAX_AGE_DAYS)) return false;
  const { version, total } = manifest;
  if (!/^[0-9a-f]{12}$/.test(version)) return false;
  await mkdir(`${folder}/${version}/d`, { recursive: true });
  await mkdir(`${folder}/${version}/i`, { recursive: true });
  const files = filesOf(total);
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let file = files.pop(); file; file = files.pop()) {
        const body = await getFresh(`${HOME}/${version}/${file}`);
        JSON.parse(body);
        await writeFile(`${folder}/${version}/${file}`, body);
      }
    }),
  );
  await writeFile(`${folder}/manifest.json`, JSON.stringify(manifest));
  console.log(`Catalog ${version} copied from the daily one: ${total} stations`);
  return true;
}
