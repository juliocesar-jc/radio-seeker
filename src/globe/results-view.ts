import type { Place } from '@/catalog/format';

const RAD = Math.PI / 180;
const CELL = 12;
/** Part of the stations that must fit on screen. A few far away do not push the camera out. */
const SHARE = 0.85;
const CLOSEST = 5;
/** Wider than this, only the whole planet will do. */
const WIDEST_DEGREES = 38;

type Vector = [x: number, y: number, z: number];

const vector = ({ lat, lon }: { lat: number; lon: number }): Vector => [
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
];

const between = (a: Vector, b: Vector) =>
  Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / RAD;

/**
 * Where to point the globe so that these results are seen: over all of them when they are together,
 * or over the part of the world with most of them. No zoom means the whole planet.
 */
export function resultsView(
  places: readonly Place[],
  counts: Int32Array,
): { lat: number; lon: number; zoom?: number } | null {
  const found = places.flatMap((place) => {
    const n = counts[place.index] ?? 0;
    // Square root: one big city does not hide a whole region.
    return n > 0 ? [{ at: vector(place), weight: Math.sqrt(n), place }] : [];
  });
  if (!found.length) return null;

  const centreOf = (group: typeof found) => {
    const sum: Vector = [0, 0, 0];
    for (const { at, weight } of group)
      for (const i of [0, 1, 2] as const) sum[i] += at[i] * weight;
    const length = Math.hypot(...sum) || 1;
    return sum.map((v) => v / length) as Vector;
  };
  const reachOf = (group: typeof found, centre: Vector) => {
    const all = group.reduce((total, { weight }) => total + weight, 0);
    let seen = 0;
    for (const { angle, weight } of group
      .map(({ at, weight }) => ({ angle: between(centre, at), weight }))
      .sort((a, b) => a.angle - b.angle)) {
      seen += weight;
      if (seen >= all * SHARE) return angle;
    }
    return 0;
  };
  const aim = ([x, y, z]: Vector) => ({
    lat: Math.asin(z) / RAD,
    lon: Math.atan2(y, x) / RAD,
  });

  const centre = centreOf(found);
  const reach = reachOf(found, centre);
  if (reach <= WIDEST_DEGREES) {
    const zoom = Math.min(CLOSEST, Math.log2(360 / Math.max(4, reach * 2.6)));
    return { ...aim(centre), zoom };
  }
  const cells = new Map<string, { weight: number; group: typeof found }>();
  for (const one of found) {
    const key = `${Math.floor(one.place.lat / CELL)},${Math.floor(one.place.lon / CELL)}`;
    const cell = cells.get(key) ?? { weight: 0, group: [] };
    cell.weight += one.weight;
    cell.group.push(one);
    cells.set(key, cell);
  }
  const [densest] = [...cells.values()].sort((a, b) => b.weight - a.weight);
  return aim(centreOf(densest?.group ?? found));
}
