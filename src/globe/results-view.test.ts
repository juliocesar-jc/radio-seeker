import { describe, expect, it } from 'vitest';
import type { Place } from '@/catalog/format';
import { resultsView } from './results-view';

const at = (index: number, lat: number, lon: number) => ({ index, lat, lon }) as Place;
const tokyo = at(0, 35.7, 139.7);
const [rio, sampa, recife] = [at(1, -22.9, -43.2), at(2, -23.5, -46.6), at(3, -8, -34.9)];
const [berlin, paris, london] = [at(4, 52.5, 13.4), at(5, 48.9, 2.3), at(6, 51.5, -0.1)];
const all = [tokyo, rio, sampa, recife, berlin, paris, london];
const view = (...counts: number[]) => resultsView(all, Int32Array.from(counts));

describe('where the globe looks for results', () => {
  it('goes down to a single city', () => {
    const tokyoOnly = view(31, 0, 0, 0, 0, 0, 0);
    expect(tokyoOnly?.lat).toBeCloseTo(35.7);
    expect(tokyoOnly?.lon).toBeCloseTo(139.7);
    expect(tokyoOnly?.zoom).toBe(5);
  });

  it('stands back to see a country', () => {
    const brazil = view(0, 10, 12, 9, 0, 0, 0);
    expect(brazil?.lon).toBeGreaterThan(-46.6);
    expect(brazil?.lon).toBeLessThan(-34.9);
    expect(brazil?.zoom).toBeGreaterThan(2.5);
    expect(brazil?.zoom).toBeLessThan(5);
  });

  it('turns the whole planet to where most of them are', () => {
    const world = view(4, 3, 3, 3, 40, 50, 60);
    expect(world?.zoom).toBeUndefined();
    expect(world?.lat).toBeGreaterThan(45);
    expect(world?.lon).toBeLessThan(15);
  });

  it('crosses the date line the short way', () => {
    const pacific = resultsView([at(0, -18, 178), at(1, -14, -172)], Int32Array.of(1, 1));
    expect(Math.abs(pacific?.lon ?? 0)).toBeGreaterThan(175);
  });

  it('stays where it is when there is nothing', () => {
    expect(view(0, 0, 0, 0, 0, 0, 0)).toBeNull();
  });
});
