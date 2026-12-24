import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type CatalogManifest, FORMAT, SOURCES } from '../../src/catalog/format.ts';
import { assertNotShrunk } from './build.ts';
import {
  type Answer,
  applyHealth,
  due,
  HIDDEN_AT,
  listen,
  NO_HEALTH,
  pointsInside,
  update,
  visit,
} from './health.ts';
import { shortenNames, splitName } from './names.ts';
import { readDirectory } from './providers/xiph.ts';
import type { RawStation } from './types.ts';

const station = (id: string, more: Partial<RawStation> = {}) =>
  ({
    id,
    source: 'radio-browser',
    name: id,
    stream: `https://${id}.example/live`,
    homepage: '',
    popularity: 0,
    ...more,
  }) as RawStation;

describe('crowded names', () => {
  it.each([
    ['0R - COFFEE LOUNGE || Background Music, Chill', 'COFFEE LOUNGE', 'Background Music, Chill'],
    ['Christmas Soul & Jazz | G-Tunes', 'Christmas Soul & Jazz', 'G-Tunes'],
    [
      'IBIZA CHILLOUT LOUNGE - Ambient, Deep House, Lounge',
      'IBIZA CHILLOUT LOUNGE',
      'Ambient, Deep House, Lounge',
    ],
    ['Antena 1 | 94.7 FM', 'Antena 1 | 94.7 FM', ''],
    ['Rádio Mix - São Paulo', 'Rádio Mix - São Paulo', ''],
    ['105 FM', '105 FM', ''],
    ['4U | Rock', '4U | Rock', ''],
  ])('%j → %j', (full, name, note) => expect(splitName(full)).toEqual({ name, note }));

  it('never leaves two sister stations with the same name', () => {
    const homepage = 'https://net.example';
    const names = shortenNames([
      station('a', { name: 'Lounge || Piano', homepage }),
      station('b', { name: 'Lounge || Guitar', homepage }),
      station('c', { name: 'Lounge || Sax', homepage: 'https://other.example' }),
    ]).map((s) => s.name);
    expect(names).toEqual(['Lounge || Piano', 'Lounge || Guitar', 'Lounge']);
  });
});

describe('which stations are on air', () => {
  let server: Server;
  let home = '';
  beforeAll(async () => {
    server = createServer((request, response) => {
      const path = request.url ?? '';
      if (path === '/silent') return;
      const [status, type] = {
        '/ok': [200, 'audio/mpeg'],
        '/page': [200, 'text/html'],
        '/no': [403, 'text/html'],
        '/bad': [502, ''],
      }[path] ?? [404, 'text/html'];
      response.writeHead(Number(status), { 'content-type': String(type) });
      response.write('x'); // Never ends, like a radio.
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    home = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  it.each<[string, Answer]>([
    ['/ok', 'alive'],
    ['/page', 'gone'],
    ['/missing', 'gone'],
    ['/no', 'refused'],
    ['/bad', 'unsure'],
    ['/silent', 'unsure'],
  ])('%s is %s', async (path, answer) => expect(await listen(home + path, 300)).toBe(answer));

  it('knows a server that is not there', async () => {
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, '127.0.0.1', resolve));
    const { port } = closed.address() as AddressInfo;
    await new Promise((resolve) => closed.close(resolve));
    expect(await listen(`http://127.0.0.1:${port}/`)).toBe('gone');
  });

  it('hides a station after failing more than once, and forgives it at once', () => {
    const [bad, ...good] = ['bad', 'b', 'c', 'd'].map((id) => station(id)) as [
      RawStation,
      ...RawStation[],
    ];
    const day = (answer: Answer) =>
      new Map<RawStation, Answer>([[bad, answer], ...good.map((s) => [s, 'alive'] as const)]);
    let health = update(NO_HEALTH, day('gone'));
    expect(applyHealth([bad], health)).toHaveLength(1);
    health = update(health, day('gone'));
    expect(health.suspects.bad).toBe(HIDDEN_AT);
    expect(applyHealth([bad], health)).toEqual([]);
    // A station that only refuses robots is not worse for it.
    expect(update(health, day('refused'))).toEqual(health);
    health = update(health, day('alive'));
    expect(applyHealth([bad], health)).toHaveLength(1);
  });

  it('spots a public name that leads into a private network', async () => {
    const to = (address: string, family = 4) =>
      pointsInside('https://radio.example/live', (async () => [{ address, family }]) as never);
    expect(await to('192.168.0.10')).toBe(true);
    expect(await to('fd00::1', 6)).toBe(true);
    expect(await to('93.184.216.34')).toBe(false);
  });

  it('blames our own network when everything fails', () => {
    const answers = new Map(['a', 'b', 'c'].map((id) => [station(id), 'unsure' as const]));
    expect(update(NO_HEALTH, answers)).toBe(NO_HEALTH);
  });

  it('moves a plain address to HTTPS once it answers there', () => {
    const plain = station('p', { stream: 'http://p.example/live' });
    const health = update(NO_HEALTH, new Map([[plain, 'alive' as const]]));
    expect(applyHealth([plain], health)[0]?.stream).toBe('https://p.example/live');
    expect(applyHealth([plain], NO_HEALTH)[0]?.stream).toBe('http://p.example/live');
  });

  it('tries everyone over the days, and the suspects every day', () => {
    const many = Array.from({ length: 4000 }, (_, i) => station(`s${i}`, { popularity: i }));
    const known = { suspects: { s1: 1 }, upgraded: [] };
    const days = [0, 1, 2].map((day) => new Set(due(many, known, day)));
    expect(days.every((d) => d.has(many[1] as RawStation) && d.size < 4000)).toBe(true);
    expect(new Set(days.flatMap((d) => [...d])).size).toBe(4000);
  });

  it('never crowds a server', async () => {
    const list = Array.from({ length: 30 }, (_, i) =>
      station(`h${i}`, { stream: `https://one.example/${i}` }),
    );
    let now = 0;
    let most = 0;
    const answers = await visit(list, async () => {
      most = Math.max(most, ++now);
      await new Promise((resolve) => setTimeout(resolve, 1));
      now--;
    });
    expect(answers.size).toBe(30);
    expect(most).toBeLessThanOrEqual(3);
  });
});

describe('a catalog that shrank', () => {
  const manifest = (total: number, rb: number) =>
    ({
      format: FORMAT,
      total,
      sources: { ...Object.fromEntries(SOURCES.map((s) => [s, 0])), 'radio-browser': rb },
    }) as CatalogManifest;

  it('is refused, in whole or in one source', () => {
    const before = manifest(80_000, 60_000);
    expect(() => assertNotShrunk(manifest(79_000, 59_000), before)).not.toThrow();
    expect(() => assertNotShrunk(manifest(50_000, 59_000), before)).toThrow('all sources');
    expect(() => assertNotShrunk(manifest(79_000, 30_000), before)).toThrow('radio-browser');
    expect(() => assertNotShrunk(manifest(100, 100), null)).toThrow('Only 100');
  });
});

it('reads the Xiph directory, without the unnamed and the videos', () => {
  const entry = (name: string, type: string, url: string) =>
    `<entry><server_name>${name}</server_name><server_type>${type}</server_type><bitrate>96</bitrate><listen_url>${url}</listen_url><genre>Jazz, Soul</genre></entry>`;
  const list = readDirectory(
    `<directory>${entry('Rock &amp; Roll', 'audio/aac', 'https://a.example/1')}${entry('no name', 'audio/mpeg', 'https://a.example/2')}${entry('TV', 'video/nsv', 'https://a.example/3')}${entry('Lost', 'audio/mpeg', '')}</directory>`,
  );
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({
    name: 'Rock & Roll',
    codec: 'AAC',
    bitrate: 96,
    tags: ['Jazz', ' Soul'],
  });
});
