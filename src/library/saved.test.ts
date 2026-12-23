import { describe, expect, it } from 'vitest';
import { savedStation, savedStations } from './saved';

const good = {
  id: 'a',
  name: 'Rádio',
  stream: 'https://a.example/live',
  homepage: 'https://a.example/',
  logo: '',
  country: 'BR',
  place: { index: 1, name: 'Curitiba', country: 'BR', lat: -25, lon: -49, tz: 'America/Sao_Paulo' },
  tags: ['rock'],
  languages: ['pt'],
};

describe('stations read from storage', () => {
  it('keeps a good one', () => expect(savedStation(good)).toMatchObject(good));

  it('drops what cannot be played', () => {
    const junk = [
      null,
      7,
      'x',
      {},
      { ...good, stream: 'javascript:alert(1)' },
      { ...good, name: 3 },
    ];
    expect(savedStations(junk)).toEqual([]);
    expect(savedStations({ length: 2 })).toEqual([]);
  });

  it('removes unsafe or broken details but keeps the station', () => {
    expect(
      savedStation({
        ...good,
        homepage: 'javascript:alert(1)',
        logo: 'http://192.168.0.1/admin.png',
        country: '<b>',
        place: { ...good.place, tz: 'Nowhere/City' },
        tags: 'rock',
      }),
    ).toMatchObject({ id: 'a', homepage: '', logo: '', country: '', place: null, tags: [] });
  });
});
