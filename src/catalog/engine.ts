import type { Filters, Position } from './filters.ts';
import {
  type CatalogCore,
  CODECS,
  type Codec,
  Flag,
  type Place,
  SOURCES,
  type Source,
} from './format.ts';
import { GENRES, type GenreId, genreBit } from './genres.ts';
import { fold } from './text.ts';

export interface Facets {
  genre: Partial<Record<GenreId, number>>;
  country: Record<string, number>;
  lang: Record<string, number>;
  codec: Partial<Record<Codec, number>>;
  source: Partial<Record<Source, number>>;
}

export interface SearchResult {
  /** Matching catalog rows, best first. */
  rows: Int32Array;
  facets: Facets;
  /** Matches hidden because their stream is plain HTTP. */
  hiddenInsecure: number;
  /** Set when the text had no match and a close spelling was used instead. */
  corrected: string | null;
}

export type Suggestion =
  | { type: 'place'; slug: string; name: string; country: string; count: number }
  | { type: 'country'; code: string; count: number }
  | { type: 'genre'; id: GenreId; count: number }
  | { type: 'lang'; code: string; count: number };

const UI_LOCALES = ['en', 'pt', 'es'] as const;

/** Names people type that differ from the gazetteer's. */
const CITY_ALIASES: Record<string, string> = {
  'pt lisbon': 'lisboa',
  'gb london': 'londres',
  'fr paris': 'paris',
  'it rome': 'roma',
  'it milan': 'milao milan milano',
  'it florence': 'florenca florencia firenze',
  'it venice': 'veneza venecia venezia',
  'it naples': 'napoles napoli',
  'it turin': 'turim torino',
  'de munich': 'munique munchen muenchen',
  'de berlin': 'berlim',
  'de koln': 'colonia cologne',
  'de hamburg': 'hamburgo',
  'es sevilla': 'sevilha seville',
  'es madrid': 'madri',
  'gr athens': 'atenas athina',
  'ru moscow': 'moscou moscu moskva',
  'cn beijing': 'pequim pekin',
  'jp tokyo': 'toquio tokio',
  'at vienna': 'viena wien',
  'ch geneve': 'genebra ginebra geneva',
  'ch zurich': 'zurique',
  'be brussels': 'bruxelas bruselas bruxelles',
  'nl amsterdam': 'amsterda amesterdao',
  'dk copenhagen': 'copenhague kobenhavn',
  'se stockholm': 'estocolmo',
  'pl warsaw': 'varsovia warszawa',
  'cz prague': 'praga praha',
  'hu budapest': 'budapeste',
  'ro bucharest': 'bucareste bucarest bucuresti',
  'ua kiev': 'kyiv kyiv',
  'tr istanbul': 'istambul estambul',
  'us new york city': 'nova york nueva york nova iorque nyc',
  'us los angeles': 'la',
  'us new orleans': 'nova orleans nueva orleans',
  'mx mexico city': 'cidade do mexico ciudad de mexico cdmx',
  'uy montevideo': 'montevideu',
  'eg cairo': 'el cairo',
  'za cape town': 'cidade do cabo ciudad del cabo',
  'kr seoul': 'seul',
  'in mumbai': 'bombaim bombay',
};

/** Readable, shareable identifiers: "br-curitiba", "us-springfield-illinois". */
function placeSlugs(places: Place[]): string[] {
  const slugify = (...parts: string[]) => fold(parts.join(' ')).replaceAll(' ', '-');
  const uses = new Map<string, number>();
  const base = places.map((p) => slugify(p.country, p.name));
  for (const slug of base) uses.set(slug, (uses.get(slug) ?? 0) + 1);
  const taken = new Set<string>();
  return places.map((p, i) => {
    let slug = base[i] ?? '';
    if ((uses.get(slug) ?? 0) > 1 && p.region) slug = slugify(p.country, p.name, p.region);
    for (let n = 2; taken.has(slug); n++) slug = `${slug.replace(/-\d+$/, '')}-${n}`;
    taken.add(slug);
    return slug;
  });
}

function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * rad) / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLon - aLon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function localHour(tz: string, now: Date): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone: tz,
  }).format(now);
  return Number.parseInt(hour, 10);
}

/** Within one edit (insert, delete, replace or swap), or two for long words. */
function isTypo(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let previous2: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(
        (previous[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, (previous2[j - 2] ?? 0) + 1);
      }
      row.push(value);
      best = Math.min(best, value);
    }
    if (best > max) return false;
    previous2 = previous;
    previous = row;
  }
  return (previous[b.length] ?? max + 1) <= max;
}

const GEM_MAX_POPULARITY = 280;

interface Term {
  text: string;
  places: Uint8Array;
  countries: Uint8Array;
  languages: Uint8Array;
  tags: Uint8Array;
  genres: number;
}

// One bit per facet: a station failing only one dimension still counts in that dimension's facet,
// which is what lets the UI say how many results each *other* option would give.
const Fail = {
  Genre: 1,
  Country: 2,
  Lang: 4,
  Codec: 8,
  Source: 16,
  Secure: 32,
  Other: 64,
} as const;

export function createEngine(core: CatalogCore) {
  const total = core.name.length;

  const places: Place[] = core.places.name.map((name, index) => ({
    index,
    name,
    region: core.places.region[index] ?? '',
    country: core.countries[core.places.country[index] ?? -1] ?? '',
    lat: core.places.lat[index] ?? 0,
    lon: core.places.lon[index] ?? 0,
    tz: core.timezones[core.places.tz[index] ?? 0] ?? 'UTC',
    isCountryHub: name === '',
  }));
  const slugs = placeSlugs(places);
  const placeBySlug = new Map(slugs.map((slug, i) => [slug, i]));

  // Leading space: a word prefix is then a plain substring test for " term".
  const names = core.name.map((name) => ` ${fold(name)}`);
  const localized = (type: 'region' | 'language', code: string) =>
    UI_LOCALES.map((l) => fold(new Intl.DisplayNames([l], { type }).of(code) ?? '')).join(' ');
  const countryText = core.countries.map(
    (c) => ` ${localized('region', c)} ${c === 'US' ? 'usa eua' : ''}`,
  );
  const languageText = core.languages.map((l) => ` ${localized('language', l)}`);
  const tagText = core.tags.map((t) => ` ${fold(t)}`);
  const placeText = places.map((p) => {
    const name = fold(p.name);
    const alias = CITY_ALIASES[`${p.country.toLowerCase()} ${name}`] ?? '';
    return ` ${name} ${fold(p.region)} ${alias}`;
  });
  const genreText = GENRES.map((g) => ` ${[g.id, ...g.match].map(fold).join(' ')}`);

  const placeTotals = new Int32Array(places.length);
  for (const p of core.place) if (p >= 0) placeTotals[p] = (placeTotals[p] ?? 0) + 1;

  let vocabulary: Map<string, number> | null = null;
  function correct(term: string): string | null {
    if (term.length < 4) return null;
    if (!vocabulary) {
      vocabulary = new Map();
      for (const text of [...names, ...placeText, ...countryText, ...genreText]) {
        for (const word of text.split(' ')) {
          if (word.length > 3) vocabulary.set(word, (vocabulary.get(word) ?? 0) + 1);
        }
      }
    }
    const max = term.length >= 7 ? 2 : 1;
    let best: string | null = null;
    let bestUses = 1;
    for (const [word, uses] of vocabulary) {
      // People rarely miss the first letter, and it keeps this instant.
      if (uses > bestUses && word[0] === term[0] && isTypo(term, word, max)) {
        best = word;
        bestUses = uses;
      }
    }
    return best;
  }

  const hits = (texts: string[], needle: string) => {
    const result = new Uint8Array(texts.length);
    for (let i = 0; i < texts.length; i++) if (texts[i]?.includes(needle)) result[i] = 1;
    return result;
  };

  function toTerm(text: string): Term {
    const needle = ` ${text}`;
    let genres = 0;
    if (text.length > 2) {
      genreText.forEach((g, bit) => {
        if (g.includes(needle)) genres |= 1 << bit;
      });
    }
    return {
      text,
      places: hits(placeText, needle),
      countries: hits(countryText, needle),
      languages: hits(languageText, needle),
      tags: hits(tagText, needle),
      genres,
    };
  }

  /** 0 when any term is missing; higher is a better match. */
  function textScore(row: number, terms: Term[], phrase: string): number {
    const name = names[row] ?? '';
    let score = 0;
    let inName = 0;
    for (const term of terms) {
      const at = name.indexOf(term.text);
      if (at > 0 && name[at - 1] === ' ') {
        const end = name[at + term.text.length];
        score += end === undefined || end === ' ' ? 24 : 16;
        inName++;
      } else if (at > 0 && term.text.length > 2) {
        score += name.includes(` ${term.text}`) ? 16 : 7;
        inName++;
      } else if (term.places[core.place[row] ?? -1]) score += 14;
      else if (term.countries[core.country[row] ?? -1]) score += 11;
      else if (term.genres & (core.genres[row] ?? 0)) score += 10;
      else if (core.tagsOf[row]?.some((t) => term.tags[t])) score += 9;
      else if (core.languagesOf[row]?.some((l) => term.languages[l])) score += 6;
      else return 0;
    }
    score /= terms.length;
    if (inName === terms.length) {
      if (name.length === phrase.length + 1) score += 40;
      else if (name.startsWith(` ${phrase}`)) score += 14;
      else if (name.includes(` ${phrase}`)) score += 8;
    }
    return score;
  }

  function run(filters: Filters, position: Position | null, phrase: string) {
    const terms = phrase ? [...new Set(phrase.split(' '))].map(toTerm) : [];
    const now = new Date();

    const genreMask = (filters.genre ?? []).reduce((mask, g) => mask | genreBit(g), 0);
    const countries =
      filters.country && new Set(filters.country.map((c) => core.countries.indexOf(c)));
    const languages = filters.lang && new Set(filters.lang.map((l) => core.languages.indexOf(l)));
    const codecs = filters.codec && new Set(filters.codec.map((c) => CODECS.indexOf(c)));
    const sources = filters.source && new Set(filters.source.map((s) => SOURCES.indexOf(s)));
    const onlyPlace = filters.place === undefined ? null : (placeBySlug.get(filters.place) ?? -2);

    let allowedPlaces: Uint8Array | null = null;
    if (filters.hour !== undefined || (filters.near !== undefined && position)) {
      const hours = core.timezones.map((tz) => localHour(tz, now));
      allowedPlaces = new Uint8Array(places.length);
      for (const p of places) {
        const inHour =
          filters.hour === undefined || hours[core.places.tz[p.index] ?? 0] === filters.hour;
        const inReach =
          filters.near === undefined ||
          !position ||
          (!p.isCountryHub && distanceKm(position.lat, position.lon, p.lat, p.lon) <= filters.near);
        allowedPlaces[p.index] = inHour && inReach ? 1 : 0;
      }
    }

    const genreCount = new Int32Array(GENRES.length);
    const countryCount = new Int32Array(core.countries.length);
    const languageCount = new Int32Array(core.languages.length);
    const codecCount = new Int32Array(CODECS.length);
    const sourceCount = new Int32Array(SOURCES.length);
    let hiddenInsecure = 0;

    const matched = new Int32Array(total);
    const scores = new Float32Array(total);
    let size = 0;

    for (let row = 0; row < total; row++) {
      const flags = core.flags[row] ?? 0;
      const place = core.place[row] ?? -1;
      const mask = core.genres[row] ?? 0;
      const country = core.country[row] ?? -1;

      if (onlyPlace !== null && place !== onlyPlace) continue;
      if (allowedPlaces && !allowedPlaces[place]) continue;
      if (filters.bitrate && (core.bitrate[row] ?? 0) < filters.bitrate) continue;
      if (filters.exact && flags & Flag.ApproxPlace) continue;

      let fail = 0;
      if (genreMask && !(mask & genreMask)) fail |= Fail.Genre;
      if (countries && !countries.has(country)) fail |= Fail.Country;
      if (languages && !core.languagesOf[row]?.some((l) => languages.has(l))) fail |= Fail.Lang;
      if (codecs && !codecs.has(core.codec[row] ?? -1)) fail |= Fail.Codec;
      if (sources && !sources.has(core.source[row] ?? -1)) fail |= Fail.Source;
      if (!filters.insecure && !(flags & Flag.Secure)) fail |= Fail.Secure;
      // More than one failed dimension: irrelevant for results and for every facet.
      if (fail & (fail - 1)) continue;

      let score = 0;
      if (terms.length) {
        score = textScore(row, terms, phrase);
        if (score === 0) continue;
      }

      if (fail === 0) {
        matched[size++] = row;
        scores[row] = score;
      } else if (fail === Fail.Secure) hiddenInsecure++;

      if (fail === 0 || fail === Fail.Genre) {
        for (let m = mask; m; m &= m - 1) {
          const bit = 31 - Math.clz32(m & -m);
          genreCount[bit] = (genreCount[bit] ?? 0) + 1;
        }
      }
      if (country >= 0 && (fail === 0 || fail === Fail.Country)) {
        countryCount[country] = (countryCount[country] ?? 0) + 1;
      }
      if (fail === 0 || fail === Fail.Lang) {
        for (const l of core.languagesOf[row] ?? []) languageCount[l] = (languageCount[l] ?? 0) + 1;
      }
      if (fail === 0 || fail === Fail.Codec) {
        const codec = core.codec[row] ?? 0;
        codecCount[codec] = (codecCount[codec] ?? 0) + 1;
      }
      if (fail === 0 || fail === Fail.Source) {
        const source = core.source[row] ?? 0;
        sourceCount[source] = (sourceCount[source] ?? 0) + 1;
      }
    }

    const facet = <K extends string>(counts: Int32Array, keys: readonly K[]) => {
      const result = {} as Record<K, number>;
      keys.forEach((key, i) => {
        const count = counts[i] ?? 0;
        if (count) result[key] = count;
      });
      return result;
    };

    const rows = matched.slice(0, size);
    sortRows(rows, scores, filters, position);
    return {
      rows,
      hiddenInsecure,
      facets: {
        genre: facet(
          genreCount,
          GENRES.map((g) => g.id),
        ),
        country: facet(countryCount, core.countries),
        lang: facet(languageCount, core.languages),
        codec: facet(codecCount, CODECS),
        source: facet(sourceCount, SOURCES),
      } satisfies Facets,
    };
  }

  // Rows arrive in popularity order and the sort is stable, so ties always favour popular stations.
  function sortRows(
    rows: Int32Array,
    scores: Float32Array,
    filters: Filters,
    position: Position | null,
  ) {
    const descending = (key: (row: number) => number) => {
      const keys = new Float64Array(total);
      for (const row of rows) keys[row] = key(row);
      rows.sort((a, b) => (keys[b] ?? 0) - (keys[a] ?? 0) || a - b);
    };
    const popularity = (row: number) => core.popularity[row] ?? 0;
    switch (filters.sort) {
      case 'popular':
        return;
      case 'trending':
        return descending((r) => core.trend[r] ?? 0);
      case 'votes':
        return descending((r) => core.votes[r] ?? 0);
      case 'quality':
        return descending((r) => core.bitrate[r] ?? 0);
      case 'gems':
        // Loved by those who found them, unknown to everybody else.
        return descending((r) => {
          return popularity(r) > GEM_MAX_POPULARITY ? -1 : (core.votes[r] ?? 0);
        });
      case 'name':
        rows.sort((a, b) => {
          const x = names[a] ?? '';
          const y = names[b] ?? '';
          return x < y ? -1 : x > y ? 1 : a - b;
        });
        return;
      default:
        if (filters.near !== undefined && position && !filters.q) {
          return descending((r) => {
            const p = places[core.place[r] ?? -1];
            return p
              ? -distanceKm(position.lat, position.lon, p.lat, p.lon) + popularity(r) / 50
              : -1e9;
          });
        }
        if (filters.q) descending((r) => (scores[r] ?? 0) + popularity(r) / 28);
    }
  }

  function search(filters: Filters, position: Position | null = null): SearchResult {
    const phrase = fold(filters.q ?? '');
    const result = run(filters, position, phrase);
    if (result.rows.length || !phrase) return { ...result, corrected: null };

    const words = phrase.split(' ');
    const fixed = words.map((word) => correct(word) ?? word).join(' ');
    if (fixed === phrase) return { ...result, corrected: null };
    const retry = run(filters, position, fixed);
    return retry.rows.length ? { ...retry, corrected: fixed } : { ...result, corrected: null };
  }

  function suggest(query: string, limit = 6): Suggestion[] {
    const phrase = fold(query);
    if (phrase.length < 2) return [];
    const needle = ` ${phrase}`;
    const found: { suggestion: Suggestion; weight: number }[] = [];
    const startBonus = (text: string) => (text.startsWith(needle) ? 3 : 1);

    placeText.forEach((text, i) => {
      const place = places[i];
      const count = placeTotals[i] ?? 0;
      if (!place || place.isCountryHub || !count) return;
      const own = ` ${fold(place.name)} ${CITY_ALIASES[`${place.country.toLowerCase()} ${fold(place.name)}`] ?? ''}`;
      if (!own.includes(needle)) return;
      const suggestion: Suggestion = {
        type: 'place',
        slug: slugs[i] ?? '',
        name: place.name,
        country: place.country,
        count,
      };
      found.push({ suggestion, weight: count * startBonus(text) });
    });
    const totals = totalsByFacet();
    core.countries.forEach((code, i) => {
      if (countryText[i]?.includes(needle) && totals.country[code]) {
        found.push({
          suggestion: { type: 'country', code, count: totals.country[code] },
          weight: totals.country[code] * 4,
        });
      }
    });
    core.languages.forEach((code, i) => {
      if (languageText[i]?.includes(needle) && totals.lang[code]) {
        found.push({
          suggestion: { type: 'lang', code, count: totals.lang[code] },
          weight: totals.lang[code] / 4,
        });
      }
    });
    GENRES.forEach((genre, i) => {
      const count = totals.genre[genre.id];
      if (count && genreText[i]?.includes(needle)) {
        found.push({ suggestion: { type: 'genre', id: genre.id, count }, weight: count * 2 });
      }
    });
    return found
      .sort((a, b) => b.weight - a.weight)
      .slice(0, limit)
      .map((f) => f.suggestion);
  }

  let facetTotals: Facets | null = null;
  const totalsByFacet = () => {
    facetTotals ??= run({ insecure: true }, null, '').facets;
    return facetTotals;
  };

  /** Stations per place for the current filters: what the globe draws. */
  function placeCounts(filters: Filters, position: Position | null = null) {
    const { rows } = search(filters, position);
    const counts = new Int32Array(places.length);
    for (const row of rows) {
      const p = core.place[row] ?? -1;
      if (p >= 0) counts[p] = (counts[p] ?? 0) + 1;
    }
    return { counts, total: rows.length };
  }

  /** What you could tune in around a point, ordered west to east like stations on a dial. */
  function around(
    centre: Position,
    filters: Filters,
    position: Position | null = null,
    limit = 48,
  ) {
    const { rows } = search({ ...filters, sort: 'popular' }, position);
    const byPlace = new Map<number, number[]>();
    for (const row of rows) {
      const p = core.place[row] ?? -1;
      if (p < 0 || places[p]?.isCountryHub) continue;
      const list = byPlace.get(p);
      if (!list) byPlace.set(p, [row]);
      else if (list.length < 5) list.push(row);
    }
    const nearest = [...byPlace.keys()]
      .map((p) => {
        const place = places[p] as Place;
        return { p, lon: place.lon, km: distanceKm(centre.lat, centre.lon, place.lat, place.lon) };
      })
      .sort((a, b) => a.km - b.km);

    const picked: { row: number; offset: number }[] = [];
    for (const { p, lon } of nearest) {
      if (picked.length >= limit) break;
      // Shortest way around the globe, so the dial does not break at the date line.
      const offset = ((lon - centre.lon + 540) % 360) - 180;
      for (const row of byPlace.get(p) ?? []) picked.push({ row, offset });
    }
    return picked
      .slice(0, limit)
      .sort((a, b) => a.offset - b.offset || a.row - b.row)
      .map((x) => x.row);
  }

  /** Popular first, but never more than `perCountry` from the same place on Earth. */
  function mix(
    filters: Filters,
    limit: number,
    perCountry: number,
    position: Position | null = null,
  ) {
    const { rows } = search(filters, position);
    const used = new Map<number, number>();
    const result: number[] = [];
    for (const row of rows) {
      const country = core.country[row] ?? -1;
      const n = used.get(country) ?? 0;
      if (n >= perCountry) continue;
      used.set(country, n + 1);
      result.push(row);
      if (result.length === limit) break;
    }
    return result;
  }

  function similar(
    target: { id?: string; row?: number; genres: number; languages: string[]; country: string },
    limit = 18,
  ) {
    const languages = new Set(target.languages.map((l) => core.languages.indexOf(l)));
    const country = core.countries.indexOf(target.country);
    const bits = (n: number) => {
      let count = 0;
      for (let m = n; m; m &= m - 1) count++;
      return count;
    };
    const wanted = bits(target.genres);
    const scored: { row: number; score: number }[] = [];
    for (let row = 0; row < total; row++) {
      if (row === target.row || !((core.flags[row] ?? 0) & Flag.Secure)) continue;
      const mask = core.genres[row] ?? 0;
      const shared = bits(mask & target.genres);
      if (wanted && !shared) continue;
      const jaccard = wanted ? shared / bits(mask | target.genres) : 0;
      const sameLanguage = core.languagesOf[row]?.some((l) => languages.has(l)) ? 0.25 : 0;
      const sameCountry = core.country[row] === country ? 0.3 : 0;
      scored.push({
        row,
        score: jaccard + sameLanguage + sameCountry + (core.popularity[row] ?? 0) / 1600,
      });
    }
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((s) => s.row);
  }

  /** A surprise worth keeping: any match, leaning towards stations somebody listens to. */
  function random(filters: Filters, position: Position | null = null): number | null {
    const { rows } = search({ ...filters, sort: 'popular' }, position);
    if (!rows.length) return null;
    return rows[Math.floor(Math.random() ** 2 * rows.length)] ?? null;
  }

  return { places, slugs, placeTotals, search, suggest, placeCounts, around, mix, similar, random };
}

export type Engine = ReturnType<typeof createEngine>;
