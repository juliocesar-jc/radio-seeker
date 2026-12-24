import { describe, expect, it } from 'vitest';
import { cityAliases, cityName } from './city-names';

describe('city names', () => {
  it('speaks the interface language and keeps unknown cities as they are', () => {
    const rome = { name: 'Rome', country: 'IT' };
    expect(cityName(rome, 'pt')).toBe('Roma');
    expect(cityName(rome, 'en')).toBe('Rome');
    expect(cityName({ name: 'Moscow', country: 'RU' }, 'es')).toBe('Moscú');
    expect(cityName({ name: 'Moscow', country: 'US' }, 'pt')).toBe('Moscow');
    expect(cityName({ name: 'Curitiba', country: 'BR' }, 'pt')).toBe('Curitiba');
  });

  it('offers other spellings to search without accents', () => {
    expect(cityAliases({ name: 'Munich', country: 'DE' })).toContain('munique');
    expect(cityAliases({ name: 'Köln', country: 'DE' })).toContain('colonia');
  });
});
