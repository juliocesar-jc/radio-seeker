import { afterEach, describe, expect, it, vi } from 'vitest';
import { seasonOf, sortOf, weatherAt } from './weather';

afterEach(() => vi.unstubAllGlobals());

it('reads the codes of the forecast', () => {
  expect([0, 2, 45, 61, 73, 81, 86, 95].map(sortOf)).toEqual([
    'clear',
    'clouds',
    'fog',
    'rain',
    'snow',
    'rain',
    'snow',
    'storm',
  ]);
});

describe('seasons', () => {
  it('are opposite in each half of the planet', () => {
    expect([0, 3, 6, 9, 11].map((month) => seasonOf(48, month))).toEqual([
      'winter',
      'spring',
      'summer',
      'autumn',
      'winter',
    ]);
    expect(seasonOf(-33, 0)).toBe('summer');
    expect(seasonOf(-33, 6)).toBe('winter');
  });
  it('do not exist near the equator', () => expect(seasonOf(-10, 0)).toBeNull());
});

describe('asking', () => {
  const answer = (body: unknown) =>
    vi.fn(async (_url: string) => new Response(JSON.stringify(body)));
  const rain = { current: { temperature_2m: 14.2, weather_code: 61, wind_speed_10m: 9 } };

  it('asks once for the same city', async () => {
    const fetcher = answer(rain);
    vi.stubGlobal('fetch', fetcher);
    const at = { lat: 38.72, lon: -9.14 };
    expect(await weatherAt(at)).toEqual({ sort: 'rain', degrees: 14.2, wind: 9 });
    await weatherAt({ lat: 38.71, lon: -9.13 });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toContain('latitude=38.7&longitude=-9.1');
  });
  it('says nothing when the answer makes no sense, and asks again later', async () => {
    const fetcher = answer({ current: { temperature_2m: 'hot' } });
    vi.stubGlobal('fetch', fetcher);
    expect(await weatherAt({ lat: 1, lon: 1 })).toBeNull();
    await weatherAt({ lat: 1, lon: 1 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
