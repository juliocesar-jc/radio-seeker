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
