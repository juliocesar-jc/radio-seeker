/**
 * Listens for a second to thousands of stations, so listeners do not have to find the silent ones.
 *
 * One bad day proves nothing: servers restart, and some stations only answer inside their country.
 * Points add up while a station keeps failing and vanish on the first good answer.
 */
import { createHash } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isPrivateHost } from '../../src/catalog/urls.ts';
import type { RawStation } from './types.ts';

/** `inside`: its name leads to a private network, which no honest station does. */
export type Answer = 'alive' | 'gone' | 'unsure' | 'refused' | 'inside';

export interface Health {
  /** Points of the stations that failed last time they were tried. */
  suspects: Record<string, number>;
  /** Stations listed with a plain address that also answer over HTTPS. */
  upgraded: string[];
}

export const NO_HEALTH: Health = { suspects: {}, upgraded: [] };

/** Two clear failures, or four days without an answer. */
export const HIDDEN_AT = 4;
const POINTS: Record<Answer, number> = {
  inside: HIDDEN_AT,
  gone: 2,
  unsure: 1,
  refused: 0,
  alive: 0,
};

const TIMEOUT = 9000;
const AT_ONCE = 240;
const PER_HOST = 3;
/** Networks with a thousand stations are built for more. */
const PER_NETWORK = 12;
/** The most popular ones are tried every day, the others take turns. */
const DAILY = 3000;
const TURNS = 3;
const UPGRADE_TURNS = 7;
/** With this many failures it is our own network that is down. */
const CREDIBLE = 0.4;

const GONE_CODES =
  /ENOTFOUND|ECONNREFUSED|CERT|TLS|SSL|UNABLE_TO|SELF_SIGNED|EPROTO|HPE_INVALID|ERR_INVALID_URL/;

/** The first bytes are enough: it hangs up as soon as the server says what it has. */
export async function listen(url: string, timeout = TIMEOUT): Promise<Answer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const { status, headers } = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'radio-catalog-builder/1.0', 'Icy-MetaData': '0' },
    });
    if (status === 404 || status === 410) return 'gone';
    // Not here, or not to a machine: people in the right place may well hear it.
    if (status === 401 || status === 403 || status === 429 || status === 451) return 'refused';
    if (status >= 400) return 'unsure';
    return /text\/html/i.test(headers.get('content-type') ?? '') ? 'gone' : 'alive';
  } catch (error) {
    const { code = '', message = '' } = ((error as Error).cause ?? {}) as Error & { code?: string };
    return GONE_CODES.test(`${code} ${message}`) ? 'gone' : 'unsure';
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

/** A public name can still lead into the listener's own network. Only the build can look it up. */
export async function pointsInside(url: string, find = lookup): Promise<boolean> {
  try {
    const addresses = await find(new URL(url).hostname, { all: true });
    return addresses.some(({ address, family }) =>
      family === 6
        ? /^(::1?$|f[cd]|fe[89ab]|::ffff:(10|127|192\.168|172\.(1[6-9]|2\d|3[01]))\.)/i.test(
            address,
          )
        : isPrivateHost(address),
    );
  } catch {
    return false;
  }
}

const turnOf = (id: string, turns: number) =>
  createHash('sha256').update(id).digest().readUInt16BE(0) % turns;
const isPlain = (station: RawStation) => station.stream.startsWith('http:');
export const overHttps = (stream: string) => stream.replace(/^http:/, 'https:');

/** These two networks publish what is on air themselves. */
const trusted = (station: RawStation) => station.source === 'lautfm' || station.source === 'somafm';

export function due(stations: RawStation[], known: Health, day: number): RawStation[] {
  const upgraded = new Set(known.upgraded);
  const popular = new Set(
    [...stations].sort((a, b) => b.popularity - a.popularity).slice(0, DAILY),
  );
  return stations.filter((s) => {
    if (trusted(s)) return false;
    if (popular.has(s) || known.suspects[s.id] || upgraded.has(s.id)) return true;
    const turns = isPlain(s) ? UPGRADE_TURNS : TURNS;
    return turnOf(s.id, turns) === day % turns;
  });
}

/** Many streams live on the same few servers: each of them gets a handful of calls at a time. */
export async function visit<T>(
  stations: RawStation[],
  call: (station: RawStation) => Promise<T>,
  atOnce = AT_ONCE,
): Promise<Map<RawStation, T>> {
  const answers = new Map<RawStation, T>();
  const hosts = new Map<string, RawStation[]>();
  for (const station of stations) {
    const host = URL.canParse(station.stream) ? new URL(station.stream).hostname : '';
    const list = hosts.get(host);
    if (list) list.push(station);
    else hosts.set(host, [station]);
  }
  const lanes = [...hosts.values()].flatMap((list) =>
    Array.from(
      {
        length: Math.min(
          list.length,
          PER_NETWORK,
          Math.max(PER_HOST, Math.ceil(list.length / 100)),
        ),
      },
      () => list,
    ),
  );
  // The longest queues first, or the last one would hold everybody.
  lanes.sort((a, b) => b.length - a.length);
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      for (let lane = lanes.shift(); lane; lane = lanes.shift()) {
        for (let station = lane.pop(); station; station = lane.pop()) {
          answers.set(station, await call(station));
        }
      }
    }),
  );
  return answers;
}

export function update(known: Health, answers: Map<RawStation, Answer>): Health {
  const suspects = { ...known.suspects };
  const upgraded = new Set(known.upgraded);
  const secure = [...answers].filter(([s]) => !isPlain(s));
  const silent = secure.filter(([, answer]) => answer === 'gone' || answer === 'unsure').length;
  if (secure.length && silent / secure.length > CREDIBLE) return known;
  for (const [station, answer] of answers) {
    if (isPlain(station)) {
      if (answer === 'alive') upgraded.add(station.id);
      else if (answer === 'gone' || answer === 'inside') upgraded.delete(station.id);
      continue;
    }
    if (answer === 'refused') continue;
    const points = (suspects[station.id] ?? 0) + POINTS[answer];
    if (answer === 'alive') delete suspects[station.id];
    else suspects[station.id] = Math.min(points, HIDDEN_AT * 2);
  }
  return { suspects, upgraded: [...upgraded].sort() };
}

export async function checkHealth(stations: RawStation[], known: Health): Promise<Health> {
  const list = due(stations, known, Math.floor(Date.now() / 86_400_000));
  const started = performance.now();
  // A server with a thousand stations is looked up once.
  const looked = new Map<string, Promise<boolean>>();
  const inside = (url: string) => {
    const host = URL.canParse(url) ? new URL(url).hostname : '';
    const known = looked.get(host) ?? pointsInside(url);
    looked.set(host, known);
    return known;
  };
  const answers = await visit(list, async (s): Promise<Answer> => {
    const url = overHttps(s.stream);
    return (await inside(url)) ? 'inside' : listen(url);
  });
  const health = update(known, answers);
  const count = (answer: Answer) => [...answers.values()].filter((a) => a === answer).length;
  console.log(
    `  listened to ${list.length} in ${Math.round((performance.now() - started) / 1000)}s:`,
    `${count('alive')} alive, ${count('gone')} gone, ${count('unsure')} unsure,`,
    `${count('refused')} refused, ${health.upgraded.length} plain addresses answer over HTTPS`,
  );
  return health;
}

export function applyHealth(stations: RawStation[], { suspects, upgraded }: Health): RawStation[] {
  const secure = new Set(upgraded);
  return stations
    .filter((s) => (suspects[s.id] ?? 0) < HIDDEN_AT)
    .map((s) => (isPlain(s) && secure.has(s.id) ? { ...s, stream: overHttps(s.stream) } : s));
}
