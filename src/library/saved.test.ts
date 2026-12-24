import { afterEach, describe, expect, it, vi } from 'vitest';
import { readStorage, safeStorage } from '@/lib/storage';
import { savedStation, savedStations } from './saved';

const place = {
  index: 3,
  name: 'Lisboa',
  region: 'Lisboa',
  country: 'PT',
  lat: 38.7,
  lon: -9.1,
  tz: 'Europe/Lisbon',
  isCountryHub: false,
};
const station = {
  id: 'a',
  name: 'A',
  stream: 'https://a.example/live',
  homepage: 'https://a.example/',
  logo: '',
  source: 'lautfm',
  country: 'PT',
  place,
  approxPlace: false,
  genres: 4,
  tags: ['jazz'],
  languages: ['pt'],
  codec: 'AAC',
  bitrate: 128,
  popularity: 0.4,
  votes: 7,
  secure: true,
  hls: false,
};

describe('stations read back', () => {
  it('come back whole when they are sound', () => {
    expect(savedStation(station)).toEqual(station);
  });

  it('never bring an object where the page writes a text', () => {
    const odd = { toString: null };
    const back = savedStation({
      ...station,
      homepage: odd,
      country: odd,
      tags: [odd, 'ok'],
      languages: odd,
      codec: odd,
      bitrate: '128',
      votes: Number.NaN,
      source: odd,
      extra: odd,
      place: { ...place, name: odd, region: odd, country: odd },
    });
    expect(back).toMatchObject({
      homepage: '',
      country: '',
      tags: ['ok'],
      languages: [],
      codec: 'OTHER',
      bitrate: 0,
      votes: 0,
      source: 'radio-browser',
      place: { name: '', region: '', country: '' },
    });
    expect(back).not.toHaveProperty('extra');
  });

  it('lose a place that is nowhere', () => {
    for (const bad of [
      null,
      'Lisboa',
      { ...place, lat: '38' },
      { ...place, lat: 200 },
      { ...place, lon: Number.NaN },
      { ...place, tz: 'Mars/Base' },
      { ...place, tz: odd() },
    ])
      expect(savedStation({ ...station, place: bad })?.place).toBeNull();
  });

  it('are left out without a name, an id or a public address', () => {
    const bad = [
      null,
      7,
      { ...station, id: '' },
      { ...station, name: {} },
      { ...station, stream: 'javascript:alert(1)' },
      { ...station, stream: 'http://10.0.0.1/' },
    ];
    expect(savedStations(bad)).toEqual([]);
    expect(savedStations({ length: 2 })).toEqual([]);
  });
});

const odd = () => ({ toString: null });

describe('a browser that forbids storage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is only forgetful', () => {
    const refuse = () => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse, removeItem: refuse });
    expect(readStorage('x')).toBeNull();
    const storage = safeStorage();
    expect(storage?.getItem('x')).toBeNull();
    expect(() => storage?.setItem('x', { state: 1 })).not.toThrow();
    expect(() => storage?.removeItem('x')).not.toThrow();
  });
});
