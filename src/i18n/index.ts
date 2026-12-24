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

  // Creating a formatter costs far more than using it, and lists show hundreds of clocks.
  const clocks = new Map<string | undefined, Intl.DateTimeFormat>();
  const clock = (timeZone?: string) => {
    const known = clocks.get(timeZone);
    if (known) return known;
    const created = new Intl.DateTimeFormat(format, {
      hour: format === 'en' ? 'numeric' : '2-digit',
      minute: '2-digit',
      timeZone,
    });
    clocks.set(timeZone, created);
    return created;
  };

  const hourOnly = new Intl.DateTimeFormat(format, { hour: 'numeric', timeZone: 'UTC' });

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
      // CLDR has "0 rádio" in Portuguese; nobody says that.
      const form = n !== 0 && plural.select(n) === 'one' ? 'one' : 'other';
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
    time: (date: Date, timeZone?: string) => clock(timeZone).format(date),
    /** For an axis: "18", or "6 PM" where the day has two halves. */
    shortHour: (hour: number) =>
      format === 'en' ? hourOnly.format(Date.UTC(2026, 0, 1, hour)) : String(hour).padStart(2, '0'),
    hour: (hour: number) => clock('UTC').format(Date.UTC(2026, 0, 1, hour)),
    date: (date: Date) => new Intl.DateTimeFormat(format, { dateStyle: 'medium' }).format(date),
  };
}

export type I18n = ReturnType<typeof createI18n>;

export function useI18n(): I18n {
  const locale = useSettings((s) => s.locale);
  return useMemo(() => createI18n(locale), [locale]);
}
