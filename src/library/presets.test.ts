import { describe, expect, it } from 'vitest';
import { assignPresets } from './presets';

const stations = (...ids: string[]) => ids.map((id) => ({ id }));

describe('memory buttons', () => {
  it('numbers favorites from the oldest on', () =>
    expect(assignPresets([], stations('c', 'b', 'a')).slice(0, 4)).toEqual(['a', 'b', 'c', null]));

  it('keeps every number when another favorite leaves, and reuses the gap', () => {
    const before = assignPresets([], stations('c', 'b', 'a'));
    const after = assignPresets(before, stations('c', 'a'));
    expect(after.slice(0, 3)).toEqual(['a', null, 'c']);
    expect(assignPresets(after, stations('d', 'c', 'a')).slice(0, 3)).toEqual(['a', 'd', 'c']);
  });

  it('survives junk and duplicates', () =>
    expect(assignPresets([1, 'a', 'a', 'zz'], stations('a')).slice(0, 4)).toEqual([
      null,
      'a',
      null,
      null,
    ]));
});
