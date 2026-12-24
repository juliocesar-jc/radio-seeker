import type { Place } from '@/catalog/format';

const TOP = 74;
const BOTTOM = -56;
/** Width over height of the piece of the world that has people in it. */
export const ATLAS_RATIO = 360 / (TOP - BOTTOM);

export interface AtlasGrid {
  columns: number;
  rows: number;
  /** Cells with at least one place, in no particular order. */
  cells: { x: number; y: number; places: number[] }[];
}

export const atlasPoint = ({ lat, lon }: Pick<Place, 'lat' | 'lon'>) => ({
  x: (lon + 180) / 360,
  y: Math.min(1, Math.max(0, (TOP - lat) / (TOP - BOTTOM))),
});

/** The world as a matrix of dots, drawn by nothing but the places that have a station. */
export function atlasGrid(places: readonly Place[], columns: number): AtlasGrid {
  const rows = Math.round(columns / ATLAS_RATIO);
  const cells = new Map<number, AtlasGrid['cells'][number]>();
  places.forEach((place, i) => {
    const point = atlasPoint(place);
    const x = Math.min(columns - 1, Math.floor(point.x * columns));
    const y = Math.min(rows - 1, Math.floor(point.y * rows));
    const cell = cells.get(y * columns + x);
    if (cell) cell.places.push(i);
    else cells.set(y * columns + x, { x, y, places: [i] });
  });
  return { columns, rows, cells: [...cells.values()] };
}

/** 0 for nothing; one station is already easy to see, and a capital does not blind the rest. */
export const glowOf = (count: number) =>
  count > 0 ? Math.min(1, 0.45 + Math.log10(count) / 4.5) : 0;

const STARS = 26;
/** Closer than this, in widths of the map, two cells are the same star. */
const APART = 0.035;
/** Further than this, in widths of the map, two stars belong to different constellations. */
const REACH = 0.16;

export interface Line {
  from: number;
  to: number;
}

/** The shortest lines that tie the brightest cells together, in the order they are drawn. */
export function constellation(grid: AtlasGrid, weights: readonly number[]): Line[] {
  const far = (a: number, b: number) => {
    const [p, q] = [grid.cells[a], grid.cells[b]];
    return p && q ? Math.hypot(p.x - q.x, p.y - q.y) / grid.columns : Infinity;
  };
  const stars: number[] = [];
  const bright = weights
    .map((weight, cell) => ({ weight, cell }))
    .filter(({ weight }) => weight > 0)
    .sort((a, b) => b.weight - a.weight);
  for (const { cell } of bright) {
    if (stars.length === STARS) break;
    // One star for each region, or they would all be in the busiest one.
    if (stars.every((star) => far(star, cell) >= APART)) stars.push(cell);
  }
  const [first, ...rest] = stars;
  if (first === undefined) return [];
  const lines: Line[] = [];
  // Of each star still alone: the closest one already tied, and how far it is.
  const ties = new Map(rest.map((cell) => [cell, { to: first, at: far(cell, first) }]));
  while (ties.size) {
    let next = -1;
    let tie = { to: -1, at: Infinity };
    for (const [cell, t] of ties) if (t.at < tie.at) [next, tie] = [cell, t];
    if (next < 0) break;
    ties.delete(next);
    if (tie.at <= REACH) lines.push({ from: tie.to, to: next });
    for (const [cell, t] of ties) {
      const at = far(cell, next);
      if (at < t.at) ties.set(cell, { to: next, at });
    }
  }
  return lines;
}
