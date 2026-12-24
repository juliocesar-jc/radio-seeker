import type { MultiPolygon } from 'geojson';
import { addProtocol } from 'maplibre-gl';
import { sunAltitude, sunPosition } from '@/lib/sun';

const SIZE = 256;
/**
 * The whole planet in one picture: twilight is smooth enough to stretch, and a globe spun fast
 * never shows a square where the night has not arrived yet.
 */
export const NIGHT_MAX_ZOOM = 0;

/** 0 in daylight, 1 once astronomical twilight ends, easing through dusk. */
export function darkness(altitude: number): number {
  const t = Math.min(1, Math.max(0, (0.035 - altitude) / 0.33));
  return t * t * (3 - 2 * t);
}

let registered = false;

/** Raster tiles with the current shadow of the Earth, painted in the browser. */
export function registerNight() {
  if (registered) return;
  registered = true;
  addProtocol('night', async ({ url }) => {
    const [, rgba = '', minutes = '0', z = 0, x = 0, y = 0] =
      /night:\/\/([\d.,]+)\/(\d+)\/(\d+)\/(\d+)\/(\d+)/.exec(url) ?? [];
    const [r = 0, g = 0, b = 0, a = 0] = rgba.split(',').map(Number);
    const sun = sunPosition(new Date(Number(minutes) * 60_000));
    const tiles = 2 ** Number(z);
    const image = new ImageData(SIZE, SIZE);
    for (let py = 0; py < SIZE; py++) {
      const mercator = Math.PI * (1 - (2 * (Number(y) + (py + 0.5) / SIZE)) / tiles);
      const lat = (Math.atan(Math.sinh(mercator)) * 180) / Math.PI;
      for (let px = 0; px < SIZE; px++) {
        const lon = ((Number(x) + (px + 0.5) / SIZE) / tiles) * 360 - 180;
        const at = (py * SIZE + px) * 4;
        image.data[at] = r;
        image.data[at + 1] = g;
        image.data[at + 2] = b;
        image.data[at + 3] = 255 * a * darkness(sunAltitude(sun, lat, lon));
      }
    }
    return { data: await createImageBitmap(image) };
  });
}

export const nightTiles = (rgba: readonly number[], date: Date) =>
  `night://${rgba.join(',')}/${Math.floor(date.getTime() / 60_000)}/{z}/{x}/{y}`;

/** Below this the map is already dark enough for light text. */
const DARK_ALTITUDE = -0.13;
const STRIP = 4;

/** The dark part of the planet as strips of longitude, precise enough to pick the colour of a name. */
export function nightShape(date: Date): MultiPolygon {
  const sun = sunPosition(date);
  const coordinates: MultiPolygon['coordinates'] = [];
  for (let west = -180; west < 180; west += STRIP) {
    const dark = [];
    for (let lat = -88; lat <= 88; lat += 2) {
      if (sunAltitude(sun, lat, west + STRIP / 2) < DARK_ALTITUDE) dark.push(lat);
    }
    const [south] = dark;
    const north = dark.at(-1);
    if (south === undefined || north === undefined) continue;
    const [s, n, east] = [south - 1, Math.min(85, north + 1), west + STRIP];
    if (s >= n) continue;
    coordinates.push([
      [
        [west, s],
        [east, s],
        [east, n],
        [west, n],
        [west, s],
      ],
    ]);
  }
  return { type: 'MultiPolygon', coordinates };
}
