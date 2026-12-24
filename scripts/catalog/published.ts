/**
 * The `catalog` branch holds what the daily job made. Builds start from it: faster than asking every
 * directory again, and a directory that is down no longer stops a release.
 */
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { promisify } from 'node:util';
import { type CatalogManifest, FORMAT, SHARD_SIZE } from '../../src/catalog/format.ts';
import type { Health } from './health.ts';
import { getFresh } from './http.ts';

const run = promisify(execFile);
const HOME = 'https://raw.githubusercontent.com/juliocesar-jc/radio-seeker/catalog';
const ARCHIVE = 'https://codeload.github.com/juliocesar-jc/radio-seeker/tar.gz/refs/heads/catalog';
const MAX_AGE_DAYS = 3;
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

/** The whole branch in one request: hundreds of small ones are refused when several builds run. */
const download = () => getFresh(ARCHIVE, async (r) => Buffer.from(await r.arrayBuffer()));

/** Copies the published catalog to `folder`. False when there is none worth using. */
export async function copyPublished(folder: string, archive = download): Promise<boolean> {
  const work = await mkdtemp(`${tmpdir()}/catalog-`);
  try {
    await writeFile(`${work}/branch.tgz`, await archive());
    await run('tar', ['-xzf', 'branch.tgz', '--strip-components=1'], { cwd: work });
    const manifest = JSON.parse(await readFile(`${work}/manifest.json`, 'utf8')) as CatalogManifest;
    if (manifest.format !== FORMAT) return false;
    const age = (Date.now() - Date.parse(manifest.generatedAt)) / 86_400_000;
    if (!(age < MAX_AGE_DAYS)) return false;
    const { version, total } = manifest;
    if (!/^[0-9a-f]{12}$/.test(version)) return false;
    await mkdir(`${folder}/${version}/d`, { recursive: true });
    await mkdir(`${folder}/${version}/i`, { recursive: true });
    for (const file of filesOf(total)) {
      const body = await readFile(`${work}/${version}/${file}`, 'utf8');
      JSON.parse(body);
      await writeFile(`${folder}/${version}/${file}`, body);
    }
    await writeFile(`${folder}/manifest.json`, JSON.stringify(manifest));
    console.log(`Catalog ${version} copied from the daily one: ${total} stations`);
    return true;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
