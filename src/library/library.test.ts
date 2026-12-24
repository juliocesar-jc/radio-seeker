import { describe, expect, it } from 'vitest';
import { convertLegacyFavorites } from './legacy';
import { toM3u } from './m3u';

const legacy = JSON.stringify([
  {
    stationuuid: 'u1',
    name: ' Mix FM\n',
    url: 'http://a.example/1',
    url_resolved: 'https://a.example/1',
    favicon: 'http://a.example/l.png',
    tags: 'pop,rock',
    countrycode: 'BR',
    codec: 'AAC+',
    bitrate: 64,
  },
  { name: 'broken' },
]);

describe('favorites from the first version', () => {
  it('survive the rewrite', () => {
    const [station, ...rest] = convertLegacyFavorites(legacy);
    expect(rest).toEqual([]);
    expect(station).toMatchObject({
      id: 'u1',
      name: 'Mix FM',
      stream: 'https://a.example/1',
      logo: 'https://a.example/l.png',
      codec: 'AAC',
      secure: true,
      tags: ['pop', 'rock'],
    });
  });
  it.each([null, '', '{}', 'not json'])('ignores %j', (value) =>
    expect(convertLegacyFavorites(value)).toEqual([]),
  );
});

it('exports a playlist other players understand', () => {
  expect(toM3u(convertLegacyFavorites(legacy))).toBe(
    '#EXTM3U\n#EXTINF:-1 tvg-logo="https://a.example/l.png",Mix FM\nhttps://a.example/1\n',
  );
});
