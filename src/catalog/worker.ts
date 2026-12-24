import { createEngine, type Engine } from './engine';
import {
  type CatalogColumns,
  type CatalogCore,
  type CatalogHead,
  type CatalogManifest,
  CODECS,
  type DetailRow,
  Flag,
  FORMAT,
  type IdBucket,
  idBucket,
  joinColumns,
  SHARD_SIZE,
  SOURCES,
  type Station,
} from './format';
import type { CatalogApi, CatalogInfo, News, Request, Response } from './protocol';

interface Loaded {
  manifest: CatalogManifest;
  root: string;
  engine: Engine;
  core: CatalogCore;
  shard: (index: number) => Promise<DetailRow[]>;
  bucket: (index: number) => Promise<IdBucket>;
  /** Settles when the whole catalog is here. */
  whole: Promise<void>;
}

interface Found {
  root: string;
  manifest: CatalogManifest;
}

/** The daily catalog is a bonus: with one at hand, nobody waits long for a newer one. */
const PATIENCE = 1200;
const MANIFEST_TIMEOUT = 8000;
const REST_RETRIES = [2000, 8000, 30_000];

let loaded: Loaded | null = null;
let bases: string[] = [];

class Gone extends Error {}

const tell = (message: Response | News) => self.postMessage(message);
const wait = (ms: number) => new Promise<null>((resolve) => setTimeout(resolve, ms, null));

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (response.status === 404) throw new Gone(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

/** Remembers successful loads only, so a flaky connection can recover. */
function memoAsync<K, V>(load: (key: K) => Promise<V>) {
  const cache = new Map<K, Promise<V>>();
  return (key: K) => {
    const known = cache.get(key);
    if (known) return known;
    const pending = load(key).catch((error) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, pending);
    return pending;
  };
}

function ready(): Loaded {
  if (!loaded) throw new Error('Catalog is not open');
  return loaded;
}

/** Catalogs this version of the app can read, newest first. */
async function catalogs(): Promise<Found[]> {
  const asks = bases.map(async (base): Promise<Found | null> => {
    try {
      const manifest = await getJson<CatalogManifest>(`${base}/manifest.json`, {
        cache: 'no-cache',
        signal: AbortSignal.timeout(MANIFEST_TIMEOUT),
      });
      return manifest.format === FORMAT ? { root: `${base}/${manifest.version}`, manifest } : null;
    } catch {
      return null;
    }
  });
  const first = await Promise.race([
    ...asks.map(async (ask) => (await ask) ?? new Promise<never>(() => {})),
    Promise.all(asks).then(() => null),
  ]);
  const found = await Promise.all(
    first ? asks.map((ask) => Promise.race([ask, wait(PATIENCE)])) : asks,
  );
  return found
    .filter((f) => f !== null)
    .sort((a, b) => (a.manifest.generatedAt < b.manifest.generatedAt ? 1 : -1));
}

async function load({ root, manifest }: Found): Promise<Loaded> {
  const { placeTotals, ...head } = await getJson<CatalogHead>(`${root}/head.json`);
  const here = manifest.version;
  // The same files may still be in the other folder.
  const roots = [root, ...bases.map((base) => `${base}/${here}`).filter((r) => r !== root)];
  const file = async <T>(path: string): Promise<T> => {
    let gone = false;
    let problem: unknown;
    for (const place of roots) {
      try {
        return await getJson<T>(`${place}/${path}`);
      } catch (error) {
        problem = error;
        gone ||= error instanceof Gone;
      }
    }
    // One folder is enough to suspect: the manifests tell whether there is something newer.
    if (gone) void replace(here);
    throw problem;
  };

  const catalog: Loaded = {
    manifest,
    root,
    core: head,
    engine: createEngine(head, { placeTotals, playable: manifest.playable }),
    shard: memoAsync((index) => file<DetailRow[]>(`d/${index}.json`)),
    bucket: memoAsync((index) => file<IdBucket>(`i/${index}.json`)),
    whole: Promise.resolve(),
  };
  if (manifest.total > head.name.length) {
    catalog.whole = grow(catalog, () => file<CatalogColumns>('rest.json'));
    catalog.whole.catch(() => {});
  }
  return catalog;
}

async function grow(catalog: Loaded, rest: () => Promise<CatalogColumns>) {
  // The first answers go out before this machine gets busy with the other stations.
  await wait(0);
  for (let tries = 0; ; tries++) {
    try {
      const core = joinColumns(catalog.core, await rest());
      catalog.engine = createEngine(core);
      catalog.core = core;
      if (loaded === catalog) tell({ news: 'grown' });
      return;
    } catch (error) {
      const pause = REST_RETRIES[tries];
      if (pause === undefined) throw error;
      await wait(pause);
    }
  }
}

const infoOf = ({ manifest, root, engine }: Loaded): CatalogInfo => ({
  manifest,
  root,
  places: engine.places,
  slugs: engine.slugs,
  placeTotals: engine.placeTotals,
});

let replacing: Promise<void> | null = null;

/** A page left open for days outlives the files it was made with. It moves on to the new ones. */
function replace(old: string) {
  replacing ??= (async () => {
    for (const found of await catalogs()) {
      if (found.manifest.version === old) continue;
      try {
        loaded = await load(found);
        return tell({ news: 'replaced', info: infoOf(loaded) });
      } catch {
        // The next one, then.
      }
    }
  })().finally(() => {
    replacing = null;
  });
  return replacing;
}

async function hydrate(rows: number[]): Promise<Station[]> {
  const { core, engine, shard } = ready();
  return Promise.all(
    rows.map(async (row): Promise<Station> => {
      const details = (await shard(Math.floor(row / SHARD_SIZE)))[row % SHARD_SIZE];
      if (!details) throw new Error(`No details for row ${row}`);
      const [id, stream, homepage, logo, note] = details;
      const flags = core.flags[row] ?? 0;
      return {
        id,
        stream,
        homepage,
        logo,
        note,
        name: core.name[row] ?? '',
        source: SOURCES[core.source[row] ?? 0] ?? 'radio-browser',
        country: core.countries[core.country[row] ?? -1] ?? '',
        place: engine.places[core.place[row] ?? -1] ?? null,
        approxPlace: (flags & Flag.ApproxPlace) !== 0,
        genres: core.genres[row] ?? 0,
        tags: (core.tagsOf[row] ?? []).map((t) => core.tags[t] ?? ''),
        languages: (core.languagesOf[row] ?? []).map((l) => core.languages[l] ?? ''),
        codec: CODECS[core.codec[row] ?? 4] ?? 'OTHER',
        bitrate: core.bitrate[row] ?? 0,
        popularity: core.popularity[row] ?? 0,
        votes: core.votes[row] ?? 0,
        secure: (flags & Flag.Secure) !== 0,
        hls: (flags & Flag.Hls) !== 0,
      };
    }),
  );
}

type Handlers = {
  [K in keyof CatalogApi]: (
    ...args: Parameters<CatalogApi[K]>
  ) => ReturnType<CatalogApi[K]> | Promise<ReturnType<CatalogApi[K]>>;
};

const handlers: Handlers = {
  async open(folders) {
    bases = folders;
    let problem: unknown = new Error('No catalog to open');
    for (const found of await catalogs()) {
      try {
        loaded = await load(found);
        return infoOf(loaded);
      } catch (error) {
        problem = error;
      }
    }
    throw problem;
  },
  search: (filters, position) => ready().engine.search(filters, position),
  suggest: (query) => ready().engine.suggest(query),
  placeCounts: (filters, position) => ready().engine.placeCounts(filters, position),
  hydrate,
  around: (centre, filters, position) => hydrate(ready().engine.around(centre, filters, position)),
  mix: (filters, limit, perCountry, position) =>
    hydrate(ready().engine.mix(filters, limit, perCountry, position)),
  async similar(station) {
    const found = await hydrate(ready().engine.similar(station, 20));
    return found.filter((s) => s.id !== station.id).slice(0, 18);
  },
  random: (filters, position, count) => hydrate(ready().engine.random(filters, position, count)),
  async find(id) {
    const catalog = ready();
    const row = (await catalog.bucket(idBucket(id)))[id];
    if (row === undefined) return null;
    if (row >= catalog.core.name.length) await catalog.whole;
    return (await hydrate([row]))[0] ?? null;
  },
};

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const handler = handlers[data.method] as (...args: unknown[]) => unknown;
    tell({ id: data.id, ok: true, value: await handler(...data.args) });
  } catch (error) {
    tell({
      id: data.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
