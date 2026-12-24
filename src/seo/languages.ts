import type { Locale } from '@/i18n/locales';

const SPEAKERS: Partial<Record<Locale, string>> = {
  pt: 'BR PT AO MZ CV GW ST TL',
  es: 'ES MX AR CO CL PE VE EC GT CU BO DO HN PY SV NI CR PA UY PR GQ',
  fr: 'FR BE LU MC SN CI ML BF NE TG BJ CD CG GA GN HT GP MQ RE GF NC PF',
  de: 'DE AT CH LI',
  it: 'IT SM VA',
};
const BY_COUNTRY = new Map(
  Object.entries(SPEAKERS).flatMap(([locale, codes]) =>
    codes.split(' ').map((code) => [code, locale as Locale] as const),
  ),
);

/** A page about a radio is written in the language of who looks for it. */
export const languageOf = (country: string): Locale => BY_COUNTRY.get(country) ?? 'en';
