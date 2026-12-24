import { beforeAll, describe, expect, it } from 'vitest';
import { GENRE_IDS } from '@/catalog/genres';
import { en } from './en';
import { es } from './es';
import { createI18n, loadLocale } from './index';
import { detectLocale, LOCALES } from './locales';
import { type MessageKey, pt } from './pt';

const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

describe('dictionaries', () => {
  it.each(Object.keys(pt) as MessageKey[])('%s keeps its placeholders in every language', (key) => {
    expect(placeholders(en[key])).toEqual(placeholders(pt[key]));
    expect(placeholders(es[key])).toEqual(placeholders(pt[key]));
    expect(en[key] && es[key]).toBeTruthy();
  });
  it('names every genre', () => {
    for (const id of GENRE_IDS) expect(pt).toHaveProperty([`genre.${id}`]);
  });
});

describe('formatting', () => {
  beforeAll(() => Promise.all(LOCALES.map((l) => loadLocale(l.id))));

  it('pluralises and formats numbers per locale', () => {
    expect(createI18n('pt').count('stations', 1)).toBe('1 rádio');
    expect(createI18n('pt').count('stations', 79241)).toBe('79.241 rádios');
    expect(createI18n('en').count('stations', 79241)).toBe('79,241 stations');
    expect(createI18n('es').count('stations', 2)).toBe('2 radios');
  });
  it('names countries and languages', () => {
    expect(createI18n('pt').country('DE')).toBe('Alemanha');
    expect(createI18n('es').language('en')).toBe('Inglés');
    expect(createI18n('en').country('??')).toBe('??');
  });
  it('detects the closest supported language', () => {
    expect(detectLocale(['fr-FR', 'es-AR', 'en'])).toBe('es');
    expect(detectLocale(['ja'])).toBe('en');
  });
});
