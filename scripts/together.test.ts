import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  isNewer,
  newCallsign,
  newRoom,
  readCallsign,
  readReaction,
  readRoom,
  readTuned,
  roomPath,
} from '../src/together/protocol.ts';
import { RELAYS } from '../src/together/relays.ts';

it('ends on the same station whatever the order of the messages', () => {
  const messages = [
    { id: 'a', turn: 1 },
    { id: 'b', turn: 2 },
    { id: 'c', turn: 2 },
  ];
  const last = (list: typeof messages) =>
    list.reduce<{ id: string; turn: number } | null>((now, m) => (isNewer(m, now) ? m : now), null);
  expect(last(messages)?.id).toBe('c');
  expect(last(messages.toReversed())?.id).toBe('c');
});

it('believes nothing a stranger sends without checking', () => {
  for (const bad of [
    null,
    'x',
    {},
    { id: 'a' },
    { id: '', turn: 1 },
    { id: 'a', turn: 1.5 },
    { id: 'a', turn: Number.MAX_SAFE_INTEGER },
    { id: 'x'.repeat(200), turn: 1 },
  ]) {
    expect(readTuned(bad)).toBeNull();
  }
  expect(readTuned({ id: 'a', turn: 3, more: '<b>' })).toEqual({ id: 'a', turn: 3 });
  expect(readReaction(0)).toBe('heart');
  for (const bad of [99, -1, 'heart', 0.5]) expect(readReaction(bad)).toBeNull();
  expect(readCallsign('<img src=x>')).toBeNull();
});

it('makes rooms and names it can read back', () => {
  expect(readRoom(new URL(roomPath(newRoom()), 'https://a.b').hash)).toHaveLength(16);
  expect(readRoom('#short')).toBeNull();
  expect(readCallsign(newCallsign())).not.toBeNull();
});

it('the site may only talk to the relays it uses', () => {
  const policy = readFileSync('vercel.json', 'utf8').match(
    /connect-src 'self' https:([^;]*);/,
  )?.[1];
  expect(policy?.trim().split(' ').sort()).toEqual([...RELAYS].sort());
});
