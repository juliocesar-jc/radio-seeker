import type { Map as MapLibre } from 'maplibre-gl';
import { expect, test } from 'vitest';
import { poseAt } from './beacon';

const RAD = Math.PI / 180;
const ZOOM = 2;
const RADIUS = (512 * 2 ** ZOOM) / (2 * Math.PI);

/** A planet seen from very far, leaning by `pitch`, with 0,0 in the middle. */
const planet = (pitch: number) =>
  ({
    getZoom: () => ZOOM,
    getPitch: () => pitch,
    getCenter: () => ({ lat: 0, lng: 0 }),
    getContainer: () => ({ clientWidth: 1000, clientHeight: 800 }),
    project: ([lon, lat]: [number, number]) => {
      const x = Math.cos(lat * RAD) * Math.sin(lon * RAD);
      const y = Math.sin(lat * RAD);
      const z = Math.cos(lat * RAD) * Math.cos(lon * RAD) - 1;
      const up = y * Math.cos(pitch * RAD) + z * Math.sin(pitch * RAD);
      return { x: 500 + x * RADIUS, y: 400 - up * RADIUS };
    },
  }) as unknown as MapLibre;

test('a mast in the middle of the planet points at the viewer', () => {
  const { east, up } = poseAt(planet(0), { lat: 0, lon: 0 });
  expect(east[0]).toBeCloseTo(1, 2);
  expect(Math.hypot(...up)).toBeLessThan(0.05);
});

test('near the edge it points away from the centre', () => {
  const { up } = poseAt(planet(0), { lat: 0, lon: 70 });
  expect(up[0]).toBeCloseTo(Math.sin(70 * RAD), 1);
  expect(up[1]).toBeCloseTo(0, 1);
});

test('with the camera leaning it stands up straight', () => {
  const { up } = poseAt(planet(46), { lat: 0, lon: 0 });
  expect(up[0]).toBeCloseTo(0, 2);
  expect(up[1]).toBeCloseTo(-Math.sin(46 * RAD), 1);
});
