import { beforeEach, expect, it } from 'vitest';
import { useSearches } from './searches';

const { note, toggle } = useSearches.getState();
beforeEach(() => useSearches.setState({ recent: [], saved: [] }));

it('keeps one entry while a word is typed, and none twice', () => {
  note({ q: 'jaz' });
  note({ q: 'jazz' });
  note({ q: 'jazz', country: ['BR'] });
  note({ q: 'jazz' });
  expect(useSearches.getState().recent).toEqual([{ q: 'jazz' }, { q: 'jazz', country: ['BR'] }]);
});

it('remembers only the last ones', () => {
  for (let hour = 0; hour < 12; hour++) note({ hour });
  expect(useSearches.getState().recent.map((f) => f.hour)).toEqual([11, 10, 9, 8, 7, 6]);
});

it('saves and removes the same search, whatever the order of its filters', () => {
  toggle({ genre: ['jazz'], country: ['BR'] });
  expect(useSearches.getState().saved).toHaveLength(1);
  toggle({ country: ['BR'], genre: ['jazz'] });
  expect(useSearches.getState().saved).toHaveLength(0);
});
