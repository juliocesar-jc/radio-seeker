/**
 * Builds the static station catalog served from `public/catalog`.
 *
 *   npm run catalog                 rebuild from the directories
 *   npm run catalog -- --listen     the same, after checking which stations are really on air
 *   npm run catalog -- --published  copy the one made by the daily job, or rebuild without it
 *   npm run catalog -- --if-missing only when there is none yet (used by `npm run dev`)
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  type CatalogColumns,
  type CatalogLists,
  type CatalogManifest,
  CODECS,
  type DetailRow,
  Flag,
  FORMAT,
  HEAD_ROWS,
  type IdBucket,
  idBucket,
  SHARD_SIZE,
  SOURCES,
} from '../../src/catalog/format.ts';
import { fold } from '../../src/catalog/text.ts';
import { httpUrl } from '../../src/catalog/urls.ts';
import {
  classify,
  cleanName,
  cleanTags,
  dedupe,
  dropSharedLogos,
  logoUrl,
  preferNative,
} from './clean.ts';
import { applyHealth, checkHealth, NO_HEALTH } from './health.ts';
import { likelyLanguage } from './languages.ts';
import { shortenNames } from './names.ts';
import { locate } from './places.ts';
import { lautfm } from './providers/lautfm.ts';
import { radioBrowser } from './providers/radio-browser.ts';
import { radioking } from './providers/radioking.ts';
import { radioParadise } from './providers/radioparadise.ts';
import { somafm } from './providers/somafm.ts';
import { xiph } from './providers/xiph.ts';
import { BUCKETS, copyPublished, publishedHealth, publishedManifest } from './published.ts';
import type { Provider, RawStation } from './types.ts';

const OUT = fileURLToPath(new URL('../../public/catalog', import.meta.url));
const TMP = `${OUT}.tmp`;
const MIN_STATIONS = 20_000;
/** Directories do not lose a fifth of their stations overnight. */
const MAX_LOSS = 0.2;

const providers: Provider[] = [radioBrowser, lautfm, somafm, radioking, radioParadise, xiph];
const wants = (option: string) => process.argv.includes(option);

async function loadProvider(provider: Provider): Promise<RawStation[]> {
  const started = performance.now();
  try {
    const stations = await provider.load();
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    console.log(`  ${provider.source.padEnd(14)} ${stations.length} stations in ${seconds}s`);
    return stations;
  } catch (error) {
    if (provider.required) throw error;
    console.warn(`  ${provider.source.padEnd(14)} skipped:`, error);
    return [];
  }
}

/** Assigns stable indexes to values in order of first appearance. */
function dictionary<T>() {
  const index = new Map<T, number>();
  return {
    values: () => [...index.keys()],
    of(value: T): number {
      let i = index.get(value);
      if (i === undefined) {
        i = index.size;
        index.set(value, i);
      }
      return i;
    },
  };
}

function tidy(station: RawStation): RawStation {
  return {
    ...station,
    // Providers serialise names such as "104.7" as numbers.
    name: cleanName(String(station.name)),
    stream: httpUrl(station.stream),
    homepage: httpUrl(station.homepage),
    logo: logoUrl(station.logo),
    country: /^[A-Z]{2}$/.test(station.country) ? station.country : '',
  };
}

/** A half-answered directory looks like a smaller world: better to keep yesterday's catalog. */
export function assertNotShrunk(now: CatalogManifest, before: CatalogManifest | null) {
  if (now.total < MIN_STATIONS) {
    throw new Error(`Only ${now.total} stations: refusing to publish a broken catalog.`);
  }
  if (!before || process.env.CATALOG_ALLOW_LOSS) return;
  const pairs: [string, number, number][] = [
    ['all sources', now.total, before.total],
    ...SOURCES.map((s): [string, number, number] => [s, now.sources[s], before.sources[s] ?? 0]),
  ];
  for (const [what, is, was] of pairs) {
    if (was > 200 && is < was * (1 - MAX_LOSS)) {
      throw new Error(`${what} went from ${was} to ${is} stations: refusing to publish.`);
    }
  }
}

async function build() {
  console.log('Fetching providers…');
  const [community = [], ...native] = await Promise.all(providers.map(loadProvider));

  const tidied = preferNative(community, native.flat())
    .map(tidy)
    .filter((s) => s.stream && s.name);
  const known = (await publishedHealth()) ?? NO_HEALTH;
  const health = wants('--listen') ? await checkHealth(tidied, known) : known;
  const onAir = applyHealth(tidied, health);
  const merged = dedupe(onAir).filter(
    // This directory says little about each station, so it only adds the ones that surely play.
    (s) => s.source !== 'xiph' || s.stream.startsWith('https:'),
  );
  const { located, places } = locate(dropSharedLogos(merged));
  const short = shortenNames(located.map((row) => row.station));

  const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
  const placeNames = new Set<string>();
  for (const { station } of located) {
    if (station.region) placeNames.add(fold(station.region));
    if (station.country) {
      placeNames.add(station.country.toLowerCase());
      placeNames.add(fold(countryNames.of(station.country) ?? ''));
    }
  }
  for (const place of places) if (place.name) placeNames.add(fold(place.name));

  const rows = located
    .map((row, i) => {
      const { station } = row;
      const tags = cleanTags(station.tags, (tag) => placeNames.has(tag));
      const guessed = station.languages.length ? null : likelyLanguage(station.country);
      return {
        ...row,
        name: short[i]?.name ?? station.name,
        note: short[i]?.note ?? '',
        tags,
        genres: classify(
          station.name,
          station.tags.map((t) => t.trim()),
        ),
        languages: guessed ? [guessed] : station.languages,
        secure: station.stream.startsWith('https:'),
      };
    })
    .sort(
      (a, b) =>
        b.station.popularity - a.station.popularity ||
        b.station.votes - a.station.votes ||
        (a.station.id < b.station.id ? -1 : 1),
    );

  const countries = dictionary<string>();
  const languages = dictionary<string>();
  const tags = dictionary<string>();
  const timezones = dictionary<string>();
  const placeIndex = new Map(places.map((p, i) => [p, i]));

  const tagUses = new Map<string, number>();
  for (const row of rows) for (const t of row.tags) tagUses.set(t, (tagUses.get(t) ?? 0) + 1);

  const round = (n: number) => Math.round(n * 1000) / 1000;
  const lists: Omit<CatalogLists, 'countries' | 'languages' | 'tags' | 'timezones'> = {
    places: {
      name: places.map((p) => p.name),
      region: places.map((p) => p.region),
      country: places.map((p) => countries.of(p.country)),
      lat: places.map((p) => round(p.lat)),
      lon: places.map((p) => round(p.lon)),
      tz: places.map((p) => timezones.of(p.tz)),
    },
  };
  const columns: CatalogColumns = {
    name: rows.map((r) => r.name),
    place: rows.map((r) => (r.place ? (placeIndex.get(r.place) ?? -1) : -1)),
    country: rows.map((r) => (r.station.country ? countries.of(r.station.country) : -1)),
    genres: rows.map((r) => r.genres),
    languagesOf: rows.map((r) => r.languages.map(languages.of)),
    tagsOf: rows.map((r) => r.tags.filter((t) => (tagUses.get(t) ?? 0) > 1).map(tags.of)),
    codec: rows.map((r) => CODECS.indexOf(r.station.codec)),
    bitrate: rows.map((r) => (r.station.bitrate > 1500 ? 0 : r.station.bitrate)),
    popularity: rows.map((r) => Math.round(r.station.popularity * 1000)),
    votes: rows.map((r) => r.station.votes),
    trend: rows.map((r) => r.station.trend),
    flags: rows.map(
      (r) =>
        (r.secure ? Flag.Secure : 0) |
        (r.station.hls ? Flag.Hls : 0) |
        (r.approx ? Flag.ApproxPlace : 0),
    ),
    source: rows.map((r) => SOURCES.indexOf(r.station.source)),
  };
  const placeTotals = places.map(() => 0);
  rows.forEach((r, i) => {
    const place = columns.place[i] ?? -1;
    if (r.secure && place >= 0) placeTotals[place] = (placeTotals[place] ?? 0) + 1;
  });
  const slice = (from: number, to?: number) =>
    Object.fromEntries(Object.entries(columns).map(([key, list]) => [key, list.slice(from, to)]));
  const headJson = JSON.stringify({
    ...lists,
    countries: countries.values(),
    languages: languages.values(),
    tags: tags.values(),
    timezones: timezones.values(),
    placeTotals,
    ...slice(0, HEAD_ROWS),
  });
  const restJson = JSON.stringify(slice(HEAD_ROWS));

  const details = rows.map(
    ({ station: s, note }): DetailRow => [s.id, s.stream, s.homepage, s.logo, note],
  );
  const buckets = Array.from({ length: BUCKETS }, (): IdBucket => ({}));
  details.forEach(([id], row) => {
    const bucket = buckets[idBucket(id)];
    if (bucket) bucket[id] = row;
  });
  // The shard contents take part in the hash: a version never mixes rows of two builds.
  const version = createHash('sha256')
    .update(String(FORMAT))
    .update(headJson)
    .update(restJson)
    .update(JSON.stringify(details))
    .digest('hex')
    .slice(0, 12);
  const manifest: CatalogManifest = {
    format: FORMAT,
    version,
    generatedAt: new Date().toISOString(),
    total: rows.length,
    playable: rows.filter((r) => r.secure).length,
    places: places.length,
    countries: countries.values().length,
    sources: Object.fromEntries(
      SOURCES.map((source) => [source, rows.filter((r) => r.station.source === source).length]),
    ) as CatalogManifest['sources'],
  };

  assertNotShrunk(manifest, await publishedManifest());

  await rm(TMP, { recursive: true, force: true });
  await mkdir(`${TMP}/${version}/d`, { recursive: true });
  await mkdir(`${TMP}/${version}/i`, { recursive: true });
  const writes = [
    writeFile(`${TMP}/manifest.json`, JSON.stringify(manifest)),
    writeFile(`${TMP}/health.json`, JSON.stringify(health)),
    writeFile(`${TMP}/${version}/head.json`, headJson),
    writeFile(`${TMP}/${version}/rest.json`, restJson),
    ...buckets.map((bucket, i) =>
      writeFile(`${TMP}/${version}/i/${i}.json`, JSON.stringify(bucket)),
    ),
  ];
  for (let shard = 0; shard * SHARD_SIZE < details.length; shard++) {
    const part = details.slice(shard * SHARD_SIZE, (shard + 1) * SHARD_SIZE);
    writes.push(writeFile(`${TMP}/${version}/d/${shard}.json`, JSON.stringify(part)));
  }
  await Promise.all(writes);
  await rm(OUT, { recursive: true, force: true });
  await rename(TMP, OUT);

  const share = (n: number) => `${Math.round((n / rows.length) * 100)}%`;
  console.log(`Catalog ${version}: ${rows.length} stations, ${places.length} places`);
  console.log(
    `  located ${share(rows.filter((r) => r.place && !r.approx).length)} exact,`,
    `${share(rows.filter((r) => r.place?.name && r.approx).length)} by city/region,`,
    `${share(rows.filter((r) => r.place && !r.place.name).length)} by country`,
  );
  console.log(
    `  genre ${share(rows.filter((r) => r.genres).length)},`,
    `language ${share(rows.filter((r) => r.languages.length).length)},`,
    `https ${share(rows.filter((r) => r.secure).length)}`,
  );
}

async function main() {
  const hasCatalog = existsSync(`${OUT}/manifest.json`);
  if (wants('--if-missing') && hasCatalog) return;
  if (wants('--published')) {
    await rm(TMP, { recursive: true, force: true });
    const copied = await copyPublished(TMP).catch((error) => {
      console.warn('The daily catalog could not be copied; building one.', error);
      return false;
    });
    if (!copied) await rm(TMP, { recursive: true, force: true });
    if (copied) {
      await rm(OUT, { recursive: true, force: true });
      return rename(TMP, OUT);
    }
  }
  try {
    await build();
  } catch (error) {
    // The daily job has to know that it failed.
    if (!hasCatalog || wants('--listen')) throw error;
    console.warn('Catalog refresh failed; keeping the existing one.', error);
  }
}

if (import.meta.main) await main();
