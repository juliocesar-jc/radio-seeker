import { describe, expect, it } from 'vitest';
import { wrap } from './wrap';

const measure = (line: string) => line.length;

describe('names on the poster', () => {
  it('breaks between words', () => {
    expect(wrap('Smooth Jazz Lounge', 11, 3, measure)).toEqual(['Smooth Jazz', 'Lounge']);
  });
  it('says when something was left out', () => {
    expect(wrap('one two three four', 7, 2, measure)).toEqual(['one two', 'three…']);
  });
  it('never overflows, even with a single endless word', () => {
    const lines = wrap('Donaudampfschifffahrt', 8, 2, measure);
    expect(lines).toEqual(['Donauda…']);
    expect(wrap('', 8, 2, measure)).toEqual([]);
  });
});
