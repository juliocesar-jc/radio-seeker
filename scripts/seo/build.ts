/**
 * Runs after the build, on what it left in `dist`: a page for each station people look for, city,
 * country and style, the pictures of their previews and the maps search engines read.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { runnerImport } from 'vite';
import type { CatalogManifest } from '../../src/catalog/format.ts';
import { render, sitemap, sitemapIndex } from '../../src/seo/html.ts';
import type { Files, Page } from '../../src/seo/types.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dist = path.join(root, 'dist');
const flags = path.join(root, 'node_modules/flag-icons/flags/4x3');
const config = {
  root,
  configFile: false as const,
  logLevel: 'error' as const,
  resolve: { alias: { '@': path.join(root, 'src') } },
};

const load = async <T>(file: string) =>
  (await runnerImport<T>(path.join(root, file), config)).module;
const json = (file: string) => JSON.parse(readFileSync(file, 'utf8'));

async function save(file: string, content: string | Buffer) {
  const target = path.join(dist, file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
}

async function inParallel<T>(items: T[], many: number, work: (item: T) => Promise<void>) {
  const queue = items.values();
  await Promise.all(
    Array.from({ length: many }, async () => {
      for (const item of queue) await work(item);
    }),
  );
}

const started = performance.now();
const [{ buildPages }, cards] = await Promise.all([
  load<{ buildPages: (files: Files) => Page[] }>('src/seo/pages.ts'),
  load<{
    CARD: { width: number; height: number };
    countryOverlay: () => string;
    genreCard: (id: string) => string;
    genreIds: () => string[];
  }>('src/seo/cards.ts'),
]);

const manifest: CatalogManifest = json(path.join(dist, 'catalog/manifest.json'));
const catalog = path.join(dist, 'catalog', manifest.version);
const shards = new Map<number, ReturnType<typeof json>>();
const pages = buildPages({
  head: json(path.join(catalog, 'head.json')),
  rest: existsSync(path.join(catalog, 'rest.json')) ? json(path.join(catalog, 'rest.json')) : null,
  shard: (index) => {
    const known = shards.get(index) ?? json(path.join(catalog, `d/${index}.json`));
    shards.set(index, known);
    return known;
  },
});
const template = readFileSync(path.join(dist, 'index.html'), 'utf8');
await inParallel(pages, 32, (page) =>
  save(`${page.path.slice(1)}/index.html`, render(template, page)),
);

const date = manifest.generatedAt.slice(0, 10);
const kinds = ['station', 'city', 'country', 'genre'];
const files = await Promise.all(
  kinds.map(async (kind) => {
    const paths = pages.map((p) => p.path).filter((p) => p.startsWith(`/${kind}/`));
    await save(`sitemap-${kind}.xml`, sitemap(paths, date));
    return `/sitemap-${kind}.xml`;
  }),
);
await save(
  'sitemap-pages.xml',
  sitemap(['/', '/discover', '/search', '/evolution', '/privacy'], date),
);
await save('sitemap.xml', sitemapIndex(['/sitemap-pages.xml', ...files], date));

const overlay = Buffer.from(cards.countryOverlay());
const { width, height } = cards.CARD;
const jpeg = { quality: 74, mozjpeg: true };
const codes = new Set(
  pages.flatMap((p) => /^\/country\/(\w\w)$/.exec(p.path)?.[1]?.toLowerCase() ?? []),
);
await inParallel(
  readdirSync(flags).filter((f) => codes.has(f.replace('.svg', ''))),
  availableParallelism(),
  async (file) => {
    const picture = await sharp(path.join(flags, file), { density: 140 })
      .resize(width, height, { fit: 'cover' })
      .composite([{ input: overlay }])
      .jpeg(jpeg)
      .toBuffer();
    await save(`og/country/${file.replace('.svg', '').toUpperCase()}.jpg`, picture);
  },
);
await inParallel(cards.genreIds(), 4, async (id) => {
  const picture = await sharp(Buffer.from(cards.genreCard(id)))
    .jpeg(jpeg)
    .toBuffer();
  await save(`og/genre/${id}.jpg`, picture);
});
console.log(
  `${pages.length} pages and ${codes.size + cards.genreIds().length} previews in ${((performance.now() - started) / 1000).toFixed(1)} s`,
);
