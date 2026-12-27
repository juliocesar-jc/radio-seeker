import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { idBucket } from '@/catalog/format';
import { GENRES } from '@/catalog/genres';

vi.mock('./assets', () => ({
  asset: (name: string) => {
    if (name === 'index.html') return readFileSync('index.html');
    if (name.startsWith('flags/'))
      return readFileSync(`node_modules/flag-icons/flags/4x3/${name.slice(6)}`);
    const face = name.slice(6).replace('.woff2', '');
    return readFileSync(
      `node_modules/@fontsource-variable/archivo/files/archivo-${face}-standard-normal.woff2`,
    );
  },
}));

const HOME = 'https://radio-seeker.vercel.app/daily';
const ROCK = 1 << GENRES.findIndex((g) => g.id === 'rock');
const LOGO = 'https://logos.example/mix.png';

const stations = [
  { id: 'famous', name: 'Famous <b>"One"</b>', logo: '' },
  { id: 'far-down', name: 'Mix FM Maceió', logo: LOGO },
];
const columns = (from: number, to: number) => ({
  name: stations.slice(from, to).map((s) => s.name),
  place: stations.slice(from, to).map(() => 0),
  country: stations.slice(from, to).map(() => 0),
  genres: stations.slice(from, to).map(() => ROCK),
});

let asked: string[] = [];
let answers: Record<string, () => Response> = {};

beforeEach(() => {
  vi.resetModules();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  asked = [];
  const json = (body: unknown) => () => Response.json(body);
  const places = {
    name: ['Maceió'],
    region: ['Alagoas'],
    country: [0],
    lat: [0],
    lon: [0],
    tz: [0],
  };
  answers = {
    [`${HOME}/manifest.json`]: json({ format: 2, version: 'abc' }),
    [`${HOME}/abc/head.json`]: json({ ...columns(0, 1), countries: ['BR'], places }),
    [`${HOME}/abc/rest.json`]: json(columns(1, 2)),
    [`${HOME}/abc/d/0.json`]: json(stations.map((s) => [s.id, 'https://s', '', s.logo, ''])),
    ...Object.fromEntries(
      stations.map((s, i) => [`${HOME}/abc/i/${idBucket(s.id)}.json`, json({ [s.id]: i })]),
    ),
  };
  vi.stubGlobal('fetch', async (url: string | URL) => {
    asked.push(String(url));
    const answer = answers[String(url)];
    if (answer) return answer();
    // Every bucket exists, even the ones without the station asked for.
    const bucket = String(url).startsWith(`${HOME}/abc/i/`) && Object.keys(answers).length > 0;
    return bucket ? Response.json({}) : new Response(null, { status: 404 });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const get = async (path: string) => {
  const { GET } = await import('./preview');
  return GET(new Request(`https://site.test${path}`));
};
const meta = (html: string, name: string) =>
  new RegExp(`(?:property|name)="${name}" content="([^"]*)"`).exec(html)?.[1];
const png = (side: number) =>
  sharp({ create: { width: side, height: side, channels: 3, background: '#00f' } })
    .png()
    .toBuffer()
    .then((b) => new Uint8Array(b));
/** Colour in the middle of the artwork. */
const middle = async (response: Response) => {
  const { data, info } = await sharp(Buffer.from(await response.arrayBuffer()))
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([1200, 630]);
  const at = (264 * info.width + 268) * info.channels;
  return [...data.subarray(at, at + 3)];
};
const isBlue = ([r = 0, g = 0, b = 0]: number[]) => b > 200 && r < 60 && g < 60;

describe('page of a shared station', () => {
  it('says which station it is, however few people listen to it', async () => {
    const response = await get('/api/preview?page=far-down');
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(meta(html, 'og:title')).toBe('Mix FM Maceió · Brasil');
    expect(meta(html, 'og:description')).toContain('Rock. Ouça Mix FM Maceió ao vivo');
    expect(meta(html, 'og:image')).toMatch(/\/og\/station\/far-down\.jpg$/);
    expect(meta(html, 'twitter:card')).toBe('summary_large_image');
    expect(html).toContain('<html lang="pt"');
  });

  it('answers at the address of the page too', async () => {
    expect((await get('/station/far-down')).status).toBe(200);
  });

  it('writes names as text, never as markup', async () => {
    const html = await (await get('/api/preview?page=famous')).text();
    expect(html).not.toContain('<b>"One"');
    expect(meta(html, 'og:title')).toBe(
      'Famous &lt;b&gt;&quot;One&quot;&lt;/b&gt; · Maceió, Brasil',
    );
  });

  it('is the app as it is when there is no such station', async () => {
    for (const id of ['nobody', '__proto__', '../../secret', 'x'.repeat(300)]) {
      const response = await get(`/api/preview?page=${encodeURIComponent(id)}`);
      expect(response.status).toBe(404);
      expect(response.headers.get('CDN-Cache-Control')).toBe('no-store');
    }
  });

  it('still opens without the catalog, and does not keep that answer', async () => {
    answers = {};
    const response = await get('/api/preview?page=famous');
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('id="root"');
    expect(response.headers.get('CDN-Cache-Control')).toBe('no-store');
  });

  it('looks in the other home of the catalog when the first is down', async () => {
    const other = 'https://raw.githubusercontent.com/juliocesar-jc/radio-seeker/catalog';
    answers = Object.fromEntries(
      Object.entries(answers).map(([url, answer]) => [url.replace(HOME, other), answer]),
    );
    expect((await get('/api/preview?page=far-down')).status).toBe(200);
  });
});

describe('picture of a shared station', () => {
  it('shows the logo', async () => {
    const file = await png(400);
    answers[LOGO] = () => new Response(file);
    const response = await get('/api/preview?card=far-down');
    expect(response.headers.get('Content-Type')).toBe('image/jpeg');
    expect(isBlue(await middle(response))).toBe(true);
  });

  it('answers at the address of the picture too', async () => {
    expect((await get('/og/station/famous.jpg')).headers.get('Content-Type')).toBe('image/jpeg');
  });

  it('draws the station when its logo is broken, tiny or a drawing', async () => {
    const tiny = await png(16);
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#00f"/></svg>';
    for (const answer of [
      () => new Response(null, { status: 500 }),
      () => new Response('<html>'),
      () => new Response(tiny),
      () => new Response(svg),
    ]) {
      answers[LOGO] = answer;
      expect(isBlue(await middle(await get('/api/preview?card=far-down')))).toBe(false);
    }
  });

  it('never follows a logo into a private network', async () => {
    const inside = 'http://169.254.169.254/latest/meta-data';
    answers[LOGO] = () => new Response(null, { status: 302, headers: { Location: inside } });
    expect((await get('/api/preview?card=far-down')).status).toBe(200);
    expect(asked).toContain(LOGO);
    expect(asked).not.toContain(inside);
  });

  it('hands the logo over to the poster, no bigger than it is', async () => {
    const file = await png(300);
    answers[LOGO] = () => new Response(file);
    for (const path of ['/api/preview?logo=far-down', '/og/logo/far-down.jpg']) {
      const response = await get(path);
      expect(response.headers.get('Content-Type')).toBe('image/jpeg');
      const { width, height } = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
      expect([width, height]).toEqual([300, 300]);
    }
  });

  it('has no logo to hand over for a station without one, or for no station', async () => {
    for (const id of ['famous', 'nobody', 'https://a.b/c.png'])
      expect((await get(`/api/preview?logo=${encodeURIComponent(id)}`)).status).toBe(404);
  });

  it('is the one of the site when there is nothing to draw', async () => {
    const response = await get('/api/preview?card=nobody');
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toMatch(/\/og\.jpg$/);
  });
});

describe('who gets the page written on demand', () => {
  const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
    rewrites: { source: string; has?: { value: string }[] }[];
  };
  const value = rewrites.find((r) => r.source === '/station/:id')?.has?.[0]?.value ?? '';
  const asks = (agent: string) => new RegExp(`^${value}$`).test(agent);

  it.each([
    'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
    'WhatsApp/2.23.20.0',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'TelegramBot (like TwitterBot)',
    'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
    'LinkedInBot/1.0 (compatible; Mozilla/5.0)',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  ])('%s', (agent) => expect(asks(agent)).toBe(true));

  it('people get the app straight away', () => {
    expect(
      asks(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36',
      ),
    ).toBe(false);
    expect(
      asks(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1',
      ),
    ).toBe(false);
  });
});
