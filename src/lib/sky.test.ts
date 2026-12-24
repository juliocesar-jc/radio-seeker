import { describe, expect, it } from 'vitest';
import { elevation, hourAt, SKY, skyGradient, skyLayers, starlight } from './sky';

describe('sky', () => {
  it('shows exactly one hour at its middle', () => {
    expect(skyLayers(6.5)).toMatchObject({ even: 6, oddness: 0 });
    expect(skyLayers(7.5)).toMatchObject({ odd: 7, oddness: 1 });
  });

  it('never changes the picture of a layer that can be seen', () => {
    let last = skyLayers(0.001);
    for (let at = 0.01; at < 24; at += 0.01) {
      const next = skyLayers(at);
      if (next.odd !== last.odd) expect(next.oddness).toBeLessThan(0.03);
      if (next.even !== last.even) expect(next.oddness).toBeGreaterThan(0.97);
      last = next;
    }
  });

  it('goes round midnight', () => {
    expect(skyLayers(0)).toEqual({ even: 0, odd: 23, oddness: 0.5 });
    expect(skyLayers(24)).toEqual({ even: 0, odd: 23, oddness: 0.5 });
    expect(skyGradient(24)).toBe(skyGradient(0));
    expect(SKY).toHaveLength(24);
  });

  it('puts the sun and the moon on the horizon at six and on top at twelve', () => {
    expect(elevation(6)).toBeCloseTo(0);
    expect(elevation(12)).toBeCloseTo(1);
    expect(elevation(18)).toBeCloseTo(0);
    expect(elevation(0)).toBeCloseTo(1);
  });

  it('has stars only at night', () => {
    expect(starlight(12)).toBe(0);
    expect(starlight(18)).toBe(0);
    expect(starlight(23)).toBe(1);
    expect(starlight(3)).toBe(1);
  });

  it('reads the clock of another place, minutes included', () => {
    const now = new Date('2026-07-01T12:30:00Z');
    expect(hourAt(now, 'Asia/Kolkata')).toBe(18);
    expect(hourAt(now, 'UTC')).toBe(12.5);
  });
});
