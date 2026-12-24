import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { FORMAT } from '../../src/catalog/format.ts';
import { copyPublished, filesOf } from './published.ts';

const VERSION = '0123456789ab';
let work = '';
beforeEach(() => {
  work = mkdtempSync(`${tmpdir()}/published-test-`);
});
afterEach(() => rmSync(work, { recursive: true, force: true }));

/** What GitHub answers for the `catalog` branch. */
function branch({ daysAgo = 0, broken = '' } = {}) {
  const root = `${work}/radio-seeker-catalog`;
  for (const folder of ['d', 'i']) mkdirSync(`${root}/${VERSION}/${folder}`, { recursive: true });
  const generatedAt = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
  const manifest = { format: FORMAT, version: VERSION, total: 1, generatedAt };
  writeFileSync(`${root}/manifest.json`, JSON.stringify(manifest));
  for (const file of filesOf(1))
    writeFileSync(`${root}/${VERSION}/${file}`, file === broken ? '{"cut' : '{}');
  execFileSync('tar', ['-czf', 'branch.tgz', 'radio-seeker-catalog'], { cwd: work });
  return async () => readFileSync(`${work}/branch.tgz`);
}

it('copies every file of the published catalog', async () => {
  expect(await copyPublished(`${work}/out`, branch())).toBe(true);
  for (const file of filesOf(1)) expect(existsSync(`${work}/out/${VERSION}/${file}`)).toBe(true);
  expect(JSON.parse(readFileSync(`${work}/out/manifest.json`, 'utf8')).version).toBe(VERSION);
});

it('leaves an old one alone', async () => {
  expect(await copyPublished(`${work}/out`, branch({ daysAgo: 5 }))).toBe(false);
});

it('refuses one with a damaged file', async () => {
  await expect(copyPublished(`${work}/out`, branch({ broken: 'i/7.json' }))).rejects.toThrow();
});
