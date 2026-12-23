/**
 * Builds the static station catalog served from `public/catalog`.
 *
 *   npm run catalog                 rebuild
 *   npm run catalog -- --if-missing only when there is none yet (used by `npm run dev`)
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  type CatalogCore,
  type CatalogManifest,
  CODECS,
  type DetailRow,
  Flag,
  SHARD_SIZE,
  SOURCES,
} from '../../src/catalog/format.ts';
import { fold } from '../../src/catalog/text.ts';
import { classify, cleanName, cleanTags, dedupe, httpUrl, preferNative } from './clean.ts';
import { likelyLanguage } from './languages.ts';
import { locate } from './places.ts';
import { lautfm } from './providers/lautfm.ts';
import { radioBrowser } from './providers/radio-browser.ts';
import { radioking } from './providers/radioking.ts';
import { somafm } from './providers/somafm.ts';
import type { Provider, RawStation } from './types.ts';

const OUT = fileURLToPath(new URL('../../public/catalog', import.meta.url));
const TMP = `${OUT}.tmp`;
const MIN_STATIONS = 20_000;

const providers: Provider[] = [radioBrowser, lautfm, somafm, radioking];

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
    // Insecure images would be blocked anyway; most hosts answer over HTTPS too.
    logo: httpUrl(station.logo).replace(/^http:/, 'https:'),
    country: /^[A-Z]{2}$/.test(station.country) ? station.country : '',
  };
}

async function build() {
  console.log('Fetching providers…');
  const [community = [], ...native] = await Promise.all(providers.map(loadProvider));

  const merged = dedupe(
    preferNative(community, native.flat())
      .map(tidy)
      .filter((s) => s.stream && s.name),
  );
  const { located, places } = locate(merged);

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
    .map((row) => {
      const { station } = row;
      const tags = cleanTags(station.tags, (tag) => placeNames.has(tag));
      const guessed = station.languages.length ? null : likelyLanguage(station.country);
      return {
        ...row,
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

  if (rows.length < MIN_STATIONS) {
    throw new Error(`Only ${rows.length} stations: refusing to publish a broken catalog.`);
  }

  const countries = dictionary<string>();
  const languages = dictionary<string>();
  const tags = dictionary<string>();
  const timezones = dictionary<string>();
  const placeIndex = new Map(places.map((p, i) => [p, i]));

  const tagUses = new Map<string, number>();
  for (const row of rows) for (const t of row.tags) tagUses.set(t, (tagUses.get(t) ?? 0) + 1);

  const round = (n: number) => Math.round(n * 1000) / 1000;
  const core: CatalogCore = {
    places: {
      name: places.map((p) => p.name),
      region: places.map((p) => p.region),
      country: places.map((p) => countries.of(p.country)),
      lat: places.map((p) => round(p.lat)),
      lon: places.map((p) => round(p.lon)),
      tz: places.map((p) => timezones.of(p.tz)),
    },
    name: rows.map((r) => r.station.name),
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
    countries: countries.values(),
    languages: languages.values(),
    tags: tags.values(),
    timezones: timezones.values(),
  };

  const details = rows.map(({ station: s }): DetailRow => [s.id, s.stream, s.homepage, s.logo]);
  const coreJson = JSON.stringify(core);
  const idsJson = JSON.stringify(details.map((d) => d[0]));
  // The shard contents take part in the hash: a version never mixes rows of two builds.
  const version = createHash('sha256')
    .update(coreJson)
    .update(JSON.stringify(details))
    .digest('hex')
    .slice(0, 12);
  const manifest: CatalogManifest = {
    version,
    generatedAt: new Date().toISOString(),
    total: rows.length,
    places: places.length,
    countries: core.countries.length,
    sources: Object.fromEntries(
      SOURCES.map((source) => [source, rows.filter((r) => r.station.source === source).length]),
    ) as CatalogManifest['sources'],
  };

  await rm(TMP, { recursive: true, force: true });
  await mkdir(`${TMP}/${version}/d`, { recursive: true });
  const writes = [
    writeFile(`${TMP}/manifest.json`, JSON.stringify(manifest)),
    writeFile(`${TMP}/${version}/core.json`, coreJson),
    writeFile(`${TMP}/${version}/ids.json`, idsJson),
  ];
  for (let shard = 0; shard * SHARD_SIZE < details.length; shard++) {
    const slice = details.slice(shard * SHARD_SIZE, (shard + 1) * SHARD_SIZE);
    writes.push(writeFile(`${TMP}/${version}/d/${shard}.json`, JSON.stringify(slice)));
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

const hasCatalog = existsSync(`${OUT}/manifest.json`);
if (process.argv.includes('--if-missing') && hasCatalog) process.exit(0);

try {
  await build();
} catch (error) {
  if (!hasCatalog) throw error;
  console.warn('Catalog refresh failed; keeping the existing one.', error);
}
