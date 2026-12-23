import { createEngine, type Engine } from './engine';
import {
  type CatalogCore,
  type CatalogManifest,
  CODECS,
  type DetailRow,
  Flag,
  SHARD_SIZE,
  SOURCES,
  type Station,
} from './format';
import type { CatalogApi, Request, Response } from './protocol';

interface Loaded {
  engine: Engine;
  core: CatalogCore;
  shard: (index: number) => Promise<DetailRow[]>;
  ids: () => Promise<string[]>;
}

let loaded: Loaded | null = null;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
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

async function hydrate(rows: number[]): Promise<Station[]> {
  const { core, engine, shard } = ready();
  return Promise.all(
    rows.map(async (row): Promise<Station> => {
      const details = (await shard(Math.floor(row / SHARD_SIZE)))[row % SHARD_SIZE];
      if (!details) throw new Error(`No details for row ${row}`);
      const [id, stream, homepage, logo] = details;
      const flags = core.flags[row] ?? 0;
      return {
        id,
        stream,
        homepage,
        logo,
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
  async open(base) {
    const manifest = await getJson<CatalogManifest>(`${base}/manifest.json`, { cache: 'no-cache' });
    const root = `${base}/${manifest.version}`;
    const core = await getJson<CatalogCore>(`${root}/core.json`);
    const engine = createEngine(core);
    const ids = memoAsync((_: 'ids') => getJson<string[]>(`${root}/ids.json`));
    loaded = {
      core,
      engine,
      shard: memoAsync((index) => getJson<DetailRow[]>(`${root}/d/${index}.json`)),
      ids: () => ids('ids'),
    };
    return {
      manifest,
      places: engine.places,
      slugs: engine.slugs,
      placeTotals: engine.placeTotals,
    };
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
  async random(filters, position) {
    const row = ready().engine.random(filters, position);
    return row === null ? null : ((await hydrate([row]))[0] ?? null);
  },
  async find(id) {
    const row = (await ready().ids()).indexOf(id);
    return row < 0 ? null : ((await hydrate([row]))[0] ?? null);
  },
};

self.onmessage = async ({ data }: MessageEvent<Request>) => {
  const reply = (response: Response) => self.postMessage(response);
  try {
    const handler = handlers[data.method] as (...args: unknown[]) => unknown;
    reply({ id: data.id, ok: true, value: await handler(...data.args) });
  } catch (error) {
    reply({
      id: data.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
