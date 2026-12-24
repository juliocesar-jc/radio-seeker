import { describe, expect, it } from 'vitest';
import { cityAliases, cityName } from './city-names';

describe('city names', () => {
  it('speaks the interface language and keeps unknown cities as they are', () => {
    const rome = { name: 'Rome', country: 'IT' };
    expect(cityName(rome, 'pt')).toBe('Roma');
    expect(cityName(rome, 'en')).toBe('Rome');
    expect(cityName({ name: 'Moscow', country: 'RU' }, 'es')).toBe('Moscú');
    expect(cityName({ name: 'Munich', country: 'DE' }, 'de')).toBe('München');
    expect(cityName({ name: 'Berlin', country: 'DE' }, 'fr')).toBe('Berlin');
    expect(cityName({ name: 'London', country: 'GB' }, 'it')).toBe('Londra');
    expect(cityName({ name: 'Moscow', country: 'US' }, 'pt')).toBe('Moscow');
    expect(cityName({ name: 'Curitiba', country: 'BR' }, 'pt')).toBe('Curitiba');
  });

  it('offers other spellings to search without accents', () => {
    expect(cityAliases({ name: 'Munich', country: 'DE' })).toContain('munique');
    expect(cityAliases({ name: 'Köln', country: 'DE' })).toContain('colonia');
  });
});
