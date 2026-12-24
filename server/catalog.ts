import {
  type CatalogColumns,
  type CatalogHead,
  type CatalogManifest,
  type DetailRow,
  FORMAT,
  type IdBucket,
  idBucket,
  SHARD_SIZE,
} from '@/catalog/format';
import { genresOf } from '@/catalog/genres';
import { absolute } from '@/seo/html';
import type { StationFacts } from '@/seo/station';

export interface SharedStation extends StationFacts {
  logo: string;
  genreMask: number;
}

/** The daily catalog, through the site's cache and, without it, from where it is kept. */
const HOMES = [
  absolute('/daily'),
  'https://raw.githubusercontent.com/juliocesar-jc/radio-seeker/catalog',
];
const TIMEOUT = 6000;
/** A new catalog comes once a day. */
const FRESH_FOR = 60 * 60 * 1000;

type Columns = Pick<CatalogColumns, 'name' | 'place' | 'country' | 'genres'>;
interface Opened {
  home: string;
  head: CatalogHead;
  /** The most listened ones, then everyone else: a much bigger file, only read when needed. */
  rest: () => Promise<Columns>;
  at: number;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return (await response.json()) as T;
}

async function open(): Promise<Opened> {
  let problem: unknown;
  for (const base of HOMES) {
    try {
      const manifest = await getJson<CatalogManifest>(`${base}/manifest.json`);
      if (manifest.format !== FORMAT) throw new Error(`Catalog format ${manifest.format}`);
      const home = `${base}/${manifest.version}`;
      const head = await getJson<CatalogHead>(`${home}/head.json`);
      let rest: Promise<Columns> | null = null;
      return {
        home,
        head,
        at: Date.now(),
        rest: () => {
          rest ??= getJson<CatalogColumns>(`${home}/rest.json`)
            .then(({ name, place, country, genres }) => ({ name, place, country, genres }))
            .catch((error) => {
              rest = null;
              throw error;
            });
          return rest;
        },
      };
    } catch (error) {
      problem = error;
    }
  }
  throw problem;
}

let opened: Promise<Opened> | null = null;

/** Kept between requests: a page and its picture are asked for one right after the other. */
async function catalog(): Promise<Opened> {
  const known = await opened?.catch(() => null);
  if (known && Date.now() - known.at < FRESH_FOR) return known;
  opened = open().catch((error) => {
    if (known) return known;
    throw error;
  });
  return opened;
}

/** Null when no station has this id. */
export async function findStation(id: string): Promise<SharedStation | null> {
  const { home, head, rest } = await catalog();
  const bucket = await getJson<IdBucket>(`${home}/i/${idBucket(id)}.json`);
  const row = Object.hasOwn(bucket, id) ? bucket[id] : undefined;
  if (row === undefined) return null;
  const first = head.name.length;
  const [shard, columns] = await Promise.all([
    getJson<DetailRow[]>(`${home}/d/${Math.floor(row / SHARD_SIZE)}.json`),
    row < first ? head : rest(),
  ]);
  const at = row < first ? row : row - first;
  const [, , homepage = '', logo = ''] = shard[row % SHARD_SIZE] ?? [];
  const spot = columns.place[at] ?? -1;
  const mask = columns.genres[at] ?? 0;
  const { places, countries } = head;
  return {
    id,
    homepage,
    logo,
    name: columns.name[at] ?? '',
    country: countries[columns.country[at] ?? -1] ?? '',
    place:
      spot < 0
        ? null
        : {
            name: places.name[spot] ?? '',
            region: places.region[spot] ?? '',
            country: countries[places.country[spot] ?? -1] ?? '',
          },
    genres: genresOf(mask),
    genreMask: mask,
  };
}
