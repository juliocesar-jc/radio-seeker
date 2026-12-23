import { useMemo } from 'react';
import { cityName } from '@/catalog/city-names';
import type { Place } from '@/catalog/format';
import { useSettings } from '@/settings/store';
import { en } from './en';
import { es } from './es';
import type { Locale } from './locales';
import { type MessageKey, type Messages, pt } from './pt';

export type { Locale } from './locales';
export { LOCALES } from './locales';

const MESSAGES: Record<Locale, Messages> = { pt, en, es };

/** Regional variants decide number, date and name formats. */
const FORMAT_LOCALE: Record<Locale, string> = { pt: 'pt-BR', en: 'en', es: 'es' };

type PluralBase = MessageKey extends infer K
  ? K extends `${infer Base}_other`
    ? Base
    : never
  : never;
export type Vars = Record<string, string | number>;

const fill = (message: string, vars: Vars = {}) =>
  message.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''));

export function createI18n(locale: Locale) {
  const messages = MESSAGES[locale];
  const format = FORMAT_LOCALE[locale];
  const number = new Intl.NumberFormat(format);
  const compact = new Intl.NumberFormat(format, { notation: 'compact', maximumFractionDigits: 1 });
  const plural = new Intl.PluralRules(format);
  const regions = new Intl.DisplayNames([format], { type: 'region' });
  const languages = new Intl.DisplayNames([format], { type: 'language' });

  const named = (names: Intl.DisplayNames, code: string) => {
    try {
      return names.of(code) ?? code;
    } catch {
      return code;
    }
  };

  return {
    locale,
    t: (key: MessageKey, vars?: Vars) => fill(messages[key], vars),
    /** Picks the plural form and formats the number: `count('stations', 1200)`. */
    count: (base: PluralBase, n: number) => {
      const form = plural.select(n) === 'one' ? 'one' : 'other';
      return fill(messages[`${base}_${form}`], { n: number.format(n) });
    },
    number: (n: number) => number.format(n),
    compact: (n: number) => compact.format(n),
    country: (code: string) => (code ? named(regions, code) : ''),
    /** City, or the country for stations that share no more than that. */
    place: (place: Pick<Place, 'name' | 'country'>) =>
      place.name ? cityName(place, locale) : named(regions, place.country),
    language: (code: string) => {
      const name = named(languages, code);
      return name.charAt(0).toLocaleUpperCase(format) + name.slice(1);
    },
    time: (date: Date, timeZone?: string) =>
      new Intl.DateTimeFormat(format, { hour: '2-digit', minute: '2-digit', timeZone }).format(
        date,
      ),
    hour: (hour: number) =>
      new Intl.DateTimeFormat(format, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      }).format(Date.UTC(2026, 0, 1, hour)),
    date: (date: Date) => new Intl.DateTimeFormat(format, { dateStyle: 'medium' }).format(date),
  };
}

export type I18n = ReturnType<typeof createI18n>;

export function useI18n(): I18n {
  const locale = useSettings((s) => s.locale);
  return useMemo(() => createI18n(locale), [locale]);
}
