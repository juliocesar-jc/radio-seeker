import { createEngine } from '@/catalog/engine';
import { joinColumns, type Place, SHARD_SIZE } from '@/catalog/format';
import { GENRE_IDS, type GenreId, genresOf } from '@/catalog/genres';
import { createI18n, type I18n, LOCALES, type Locale, loadLocale } from '@/i18n';
import { citiesOf, neighbours } from '@/places/places';
import { absolute, escapeHtml, link, list } from './html';
import { languageOf } from './languages';
import type { Files, Page } from './types';

// While the module loads: whoever runs it closes the door to later imports.
await Promise.all(LOCALES.map((l) => loadLocale(l.id)));

/** The stations people look for by name. The others have their city, country and style. */
export const STATIONS = 3000;
/** A page with one or two radios says less than its country's. */
const CITY_MIN = 3;
const LISTED = 40;

interface Row {
  row: number;
  id: string;
  name: string;
  logo: string;
  homepage: string;
  place: Place | null;
  country: string;
  genres: GenreId[];
}

/** Previews are drawn from bitmaps, over HTTPS. */
const usable = (logo: string) => /^https:/.test(logo) && !/\.(svg|ico)(\?|$)/i.test(logo);

export function buildPages({ head, rest, shard }: Files): Page[] {
  const { placeTotals: _, ...core } = head;
  const whole = rest ? joinColumns(core, rest) : core;
  const engine = createEngine(whole);
  const { places, slugs, placeTotals } = engine;
  const i18nOf = (country: string) => createI18n(languageOf(country));

  const details = (row: number): Row => {
    const [id = '', , homepage = '', logo = ''] =
      shard(Math.floor(row / SHARD_SIZE))[row % SHARD_SIZE] ?? [];
    return {
      row,
      id,
      homepage,
      logo,
      name: whole.name[row] ?? '',
      place: places[whole.place[row] ?? -1] ?? null,
      country: whole.countries[whole.country[row] ?? -1] ?? '',
      genres: genresOf(whole.genres[row] ?? 0),
    };
  };
  const card = (country: string) => ({
    url: absolute(country ? `/og/country/${country}.jpg` : '/og.jpg'),
    wide: true,
  });
  const styles = (i18n: I18n, genres: GenreId[]) =>
    genres
      .slice(0, 3)
      .map((g) => i18n.t(`genre.${g}`))
      .join(', ');
  const stationLink = (i18n: I18n, s: Row) =>
    link(`/station/${s.id}`, s.name, styles(i18n, s.genres));
  const cityLink = (i18n: I18n, p: Place) =>
    link(
      `/city/${slugs[p.index]}`,
      i18n.place(p),
      i18n.count('stations', placeTotals[p.index] ?? 0),
    );
  const items = (stations: Row[]) =>
    stations.map((s, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absolute(`/station/${s.id}`),
      name: s.name,
    }));
  const crumbs = (...trail: [name: string, path: string][]) => ({
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: absolute(path),
    })),
  });
  const graph = (...nodes: unknown[]) => ({ '@context': 'https://schema.org', '@graph': nodes });
  const first = (rows: ArrayLike<number>, n: number) => Array.from(rows).slice(0, n).map(details);

  const pages: Page[] = [];

  const fixed = (path: string, locale: Locale, title: string, description: string, body = '') =>
    pages.push({
      path,
      lang: locale,
      title,
      description,
      image: card(''),
      body: `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p>${body}`,
    });
  const en = createI18n('en');
  const countries = [...new Set(places.map((p) => p.country))].filter(Boolean).sort();
  fixed(
    '/discover',
    'en',
    en.t('nav.discover'),
    en.t('discover.description'),
    list(GENRE_IDS.map((id) => link(`/genre/${id}`, en.t(`genre.${id}`)))) +
      list(countries.map((code) => link(`/country/${code}`, en.country(code)))),
  );

  for (let row = 0; row < Math.min(STATIONS, whole.name.length); row++) {
    const s = details(row);
    if (!s.id) continue;
    const i18n = i18nOf(s.country);
    const country = i18n.country(s.country);
    const city = s.place?.name ? i18n.place(s.place) : '';
    const where = [city, country].filter(Boolean).join(', ');
    const near = s.place?.name
      ? first(engine.search({ place: slugs[s.place.index] ?? '' }, null).rows, 9).filter(
          (o) => o.row !== row,
        )
      : [];
    const image = usable(s.logo) ? { url: s.logo, wide: false } : card(s.country);
    pages.push({
      path: `/station/${s.id}`,
      lang: i18n.locale,
      title: where ? `${s.name}, ${where}` : s.name,
      description: i18n.t('station.description', { name: s.name, place: where || '–' }),
      image,
      body: [
        `<h1>${escapeHtml(s.name)}</h1>`,
        `<p>${escapeHtml(i18n.t('station.description', { name: s.name, place: where || '–' }))}</p>`,
        `<p>${escapeHtml(styles(i18n, s.genres))}</p>`,
        list([
          ...(s.place?.name ? [cityLink(i18n, s.place)] : []),
          ...(s.country ? [link(`/country/${s.country}`, country)] : []),
          ...s.genres.map((g) => link(`/genre/${g}`, i18n.t(`genre.${g}`))),
        ]),
        near.length > 1
          ? `<h2>${escapeHtml(i18n.t('place.title', { place: city }))}</h2>${list(near.map((o) => stationLink(i18n, o)))}`
          : '',
      ].join(''),
      data: graph({
        '@type': 'RadioStation',
        name: s.name,
        url: absolute(`/station/${s.id}`),
        ...(s.homepage && { sameAs: s.homepage }),
        image: image.url,
        ...(s.country && {
          address: {
            '@type': 'PostalAddress',
            ...(city && { addressLocality: s.place?.name }),
            ...(s.place?.region && { addressRegion: s.place.region }),
            addressCountry: s.country,
          },
        }),
      }),
    });
  }

  for (const place of places) {
    const n = placeTotals[place.index] ?? 0;
    if (place.isCountryHub || n < CITY_MIN) continue;
    const i18n = i18nOf(place.country);
    const slug = slugs[place.index] ?? '';
    const name = i18n.place(place);
    const country = i18n.country(place.country);
    const stations = first(engine.search({ place: slug }, null).rows, LISTED);
    const title = i18n.t('place.title', { place: `${name}, ${country}` });
    const description = i18n.t('place.description', { place: name, n: i18n.number(n) });
    pages.push({
      path: `/city/${slug}`,
      lang: i18n.locale,
      title,
      description,
      image: card(place.country),
      body: [
        `<h1>${escapeHtml(name)}</h1><p>${escapeHtml(description)}</p>`,
        list(stations.map((s) => stationLink(i18n, s))),
        `<h2>${escapeHtml(i18n.t('place.near'))}</h2>`,
        list([
          ...neighbours(place, places, placeTotals).map((p) => cityLink(i18n, p)),
          link(`/country/${place.country}`, country),
        ]),
      ].join(''),
      data: graph(
        { '@type': 'ItemList', name: title, itemListElement: items(stations) },
        crumbs(
          ['Radio Seeker', '/'],
          [country, `/country/${place.country}`],
          [name, `/city/${slug}`],
        ),
      ),
    });
  }

  for (const code of countries) {
    const { rows } = engine.search({ country: [code] }, null);
    if (!rows.length) continue;
    const i18n = i18nOf(code);
    const name = i18n.country(code);
    const stations = first(rows, LISTED);
    const cities = citiesOf(code, places, placeTotals).filter(
      (p) => (placeTotals[p.index] ?? 0) >= CITY_MIN,
    );
    const title = i18n.t('place.title', { place: name });
    const description = i18n.t('place.description', { place: name, n: i18n.number(rows.length) });
    pages.push({
      path: `/country/${code}`,
      lang: i18n.locale,
      title,
      description,
      image: card(code),
      body: [
        `<h1>${escapeHtml(name)}</h1><p>${escapeHtml(description)}</p>`,
        list(cities.map((p) => cityLink(i18n, p))),
        list(stations.map((s) => stationLink(i18n, s))),
      ].join(''),
      data: graph(
        { '@type': 'ItemList', name: title, itemListElement: items(stations) },
        crumbs(['Radio Seeker', '/'], [name, `/country/${code}`]),
      ),
    });
  }

  for (const id of GENRE_IDS) {
    const { rows, facets } = engine.search({ genre: [id] }, null);
    if (!rows.length) continue;
    const name = en.t(`genre.${id}`);
    const title = en.t('place.genreTitle', { genre: name });
    const description = en.t('place.genreDescription', { genre: name, n: en.number(rows.length) });
    const stations = first(rows, LISTED);
    pages.push({
      path: `/genre/${id}`,
      lang: 'en',
      title,
      description,
      image: { url: absolute(`/og/genre/${id}.jpg`), wide: true },
      body: [
        `<h1>${escapeHtml(name)}</h1><p>${escapeHtml(description)}</p>`,
        list(stations.map((s) => stationLink(en, s))),
        list(
          Object.entries(facets.country)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 20)
            .map(([code]) => link(`/country/${code}`, en.country(code))),
        ),
      ].join(''),
      data: graph({ '@type': 'ItemList', name: title, itemListElement: items(stations) }),
    });
  }
  return pages;
}
