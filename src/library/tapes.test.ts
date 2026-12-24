import { beforeEach, expect, it } from 'vitest';
import { MAX_ON_TAPE, readTapeLink, savedTapes, tapeLink, useTapes } from './tapes';

const UUID = '6116adf7-d0c7-49ca-91d9-c9e5553d250c';

beforeEach(() => useTapes.setState({ tapes: [] }));

it('a tape survives the trip inside a link', () => {
  const tape = { name: 'Manhã / café #1 ☕', stations: [UUID, 'laut-rock.antenne', 'soma-u80s'] };
  const url = new URL(tapeLink(tape), 'https://radio.example');
  expect(url.pathname).toBe('/tape');
  expect(readTapeLink(url.hash)).toEqual(tape);
});

it('a broken or empty link is not a tape', () => {
  for (const hash of ['', '#', '#name', '#%E0%A4%A/AAAA', '#name/!!!.???', '#/~soma-u80s']) {
    expect(readTapeLink(hash)).toBeNull();
  }
});

it('takes from storage only what a tape can be', () => {
  const huge = Array.from({ length: 500 }, (_, i) => `s${i}`);
  const tapes = savedTapes([
    null,
    { id: 'a', name: '  Jazz \n noite ', stations: ['x', 'x', 3, null] },
    { id: 'a', name: 'Twin', stations: [] },
    { id: 'b', name: ' ', stations: [] },
    { id: 'c', name: 'Big', stations: huge },
  ]);
  expect(tapes.map((t) => t.name)).toEqual(['Jazz noite', 'Big']);
  expect(tapes[0]?.stations).toEqual(['x']);
  expect(tapes[1]?.stations).toHaveLength(MAX_ON_TAPE);
});

it('changes a tape in its place', () => {
  const { save, remove } = useTapes.getState();
  const first = save({ name: 'One', stations: ['a'] });
  save({ name: 'Two', stations: [] });
  save({ id: first, name: 'First', stations: ['a', 'b'] });
  expect(useTapes.getState().tapes.map((t) => [t.name, t.stations.length])).toEqual([
    ['First', 2],
    ['Two', 0],
  ]);
  remove(first);
  expect(useTapes.getState().tapes.map((t) => t.name)).toEqual(['Two']);
});
