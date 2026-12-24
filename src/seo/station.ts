import type { Place } from '@/catalog/format';
import type { GenreId } from '@/catalog/genres';
import type { I18n } from '@/i18n';
import { absolute, escapeHtml, link, list } from './html';
import type { Page } from './types';

export interface StationFacts {
  id: string;
  name: string;
  homepage: string;
  country: string;
  place: Pick<Place, 'name' | 'region' | 'country'> | null;
  genres: GenreId[];
}

export const stylesOf = (i18n: I18n, genres: GenreId[]) =>
  genres
    .slice(0, 3)
    .map((g) => i18n.t(`genre.${g}`))
    .join(', ');

/** "Maceió, Brasil", or as much of it as the station tells. */
export const whereabouts = (i18n: I18n, s: Pick<StationFacts, 'place' | 'country'>) =>
  [s.place?.name ? i18n.place(s.place) : '', i18n.country(s.country)].filter(Boolean).join(', ');

/** A station's page, whether it was made with the site or on demand. The links are safe markup. */
export function stationPage(i18n: I18n, s: StationFacts, links = { city: '', near: '' }): Page {
  const country = i18n.country(s.country);
  const city = s.place?.name ? i18n.place(s.place) : '';
  const where = whereabouts(i18n, s);
  const styles = stylesOf(i18n, s.genres);
  const invitation = i18n.t('station.description', { name: s.name, place: where || '–' });
  const path = `/station/${encodeURIComponent(s.id)}`;
  const image = absolute(`/og/station/${encodeURIComponent(s.id)}.jpg`);
  return {
    path,
    lang: i18n.locale,
    // "Mix FM Maceió" already says the city.
    title: [s.name, s.name.includes(city) ? country : where].filter(Boolean).join(' · '),
    description: styles ? `${styles}. ${invitation}` : invitation,
    image: { url: image },
    body: [
      `<h1>${escapeHtml(s.name)}</h1>`,
      `<p>${escapeHtml(invitation)}</p>`,
      `<p>${escapeHtml(styles)}</p>`,
      list([
        ...(links.city ? [links.city] : []),
        ...(s.country ? [link(`/country/${s.country}`, country)] : []),
        ...s.genres.map((g) => link(`/genre/${g}`, i18n.t(`genre.${g}`))),
      ]),
      links.near
        ? `<h2>${escapeHtml(i18n.t('place.title', { place: city }))}</h2>${links.near}`
        : '',
    ].join(''),
    data: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'RadioStation',
          name: s.name,
          url: absolute(path),
          ...(s.homepage && { sameAs: s.homepage }),
          image,
          ...(s.country && {
            address: {
              '@type': 'PostalAddress',
              ...(city && { addressLocality: s.place?.name }),
              ...(s.place?.region && { addressRegion: s.place.region }),
              addressCountry: s.country,
            },
          }),
        },
      ],
    },
  };
}
