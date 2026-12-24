import { cityName } from '@/catalog/city-names';
import type { Place } from '@/catalog/format';
import { useSettings } from '@/settings/store';
import type { Locale } from './locales';
import type { MessageKey, Messages } from './pt';

export type { Locale } from './locales';
export { LOCALES } from './locales';

/** Nobody reads the app in two languages at once: each one is a file of its own. */
const FILES: Record<Locale, () => Promise<Messages>> = {
  pt: () => import('./pt').then((m) => m.pt),
  en: () => import('./en').then((m) => m.en),
  es: () => import('./es').then((m) => m.es),
  fr: () => import('./fr').then((m) => m.fr),
  de: () => import('./de').then((m) => m.de),
  it: () => import('./it').then((m) => m.it),
};
const loaded = new Map<Locale, Messages>();

const RETRY_AFTER = 400;

/** Has to be done before anything is shown in this language. */
export async function loadLocale(locale: Locale): Promise<void> {
  if (loaded.has(locale)) return;
  const load = FILES[locale];
  // One stumble of the network must not cost anyone their language.
  const messages = await load().catch(async () => {
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER));
    return load();
  });
  loaded.set(locale, messages);
}

/** For this visit only: the choice of the listener stays as it is. */
export async function loadLocaleOrEnglish(locale: Locale): Promise<void> {
  try {
    await loadLocale(locale);
  } catch {
    loaded.set(locale, await FILES.en());
  }
}

export async function changeLocale(locale: Locale): Promise<void> {
  await loadLocale(locale);
  useSettings.getState().update({ locale });
}

/** Regional variants decide number, date and name formats. */
const FORMAT_LOCALE: Record<Locale, string> = {
  pt: 'pt-BR',
  en: 'en',
  es: 'es',
  fr: 'fr',
  de: 'de',
  it: 'it',
};

const MONDAY_FIRST: readonly Locale[] = ['es', 'fr', 'de', 'it'];

type PluralBase = MessageKey extends infer K
  ? K extends `${infer Base}_other`
    ? Base
    : never
  : never;
export type Vars = Record<string, string | number>;

const fill = (message: string, vars: Vars = {}) =>
  message.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''));

function create(locale: Locale, messages: Messages) {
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

  // Only one country with this many radios thinks in Fahrenheit.
  const fahrenheit = /-US$/i.test(globalThis.navigator?.language ?? '');
  const temperature = new Intl.NumberFormat(format, {
    style: 'unit',
    unit: fahrenheit ? 'fahrenheit' : 'celsius',
    unitDisplay: 'narrow',
    maximumFractionDigits: 0,
  });
  // 1 March 2026 was a Sunday.
  const weekday = (width: 'narrow' | 'long') =>
    new Intl.DateTimeFormat(format, { weekday: width, timeZone: 'UTC' });
  const [narrow, long] = [weekday('narrow'), weekday('long')];
  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const day = (i + (MONDAY_FIRST.includes(locale) ? 1 : 0)) % 7;
    const date = Date.UTC(2026, 2, 1 + day);
    return { day, narrow: narrow.format(date), long: long.format(date) };
  });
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
    /** From degrees Celsius. */
    degrees: (c: number) => temperature.format(fahrenheit ? c * 1.8 + 32 : c),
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
    /** The week in the order this language counts it. 0 is Sunday. */
    weekdays,
    shortDate: (date: Date) =>
      new Intl.DateTimeFormat(format, { day: '2-digit', month: '2-digit', year: '2-digit' }).format(
        date,
      ),
    /** "quinta-feira, 24 de dezembro" */
    day: (date: Date) =>
      new Intl.DateTimeFormat(format, { weekday: 'long', day: 'numeric', month: 'long' }).format(
        date,
      ),
    date: (date: Date) => new Intl.DateTimeFormat(format, { dateStyle: 'medium' }).format(date),
  };
}

export type I18n = ReturnType<typeof create>;

const ready = new Map<Locale, I18n>();

/** Made once per language: its formatters are the slow part, and every component needs them. */
export function createI18n(locale: Locale): I18n {
  const known = ready.get(locale);
  if (known) return known;
  const messages = loaded.get(locale);
  if (!messages) throw new Error(`Language not loaded: ${locale}`);
  const i18n = create(locale, messages);
  ready.set(locale, i18n);
  return i18n;
}

export function useI18n(): I18n {
  return createI18n(useSettings((s) => s.locale));
}
