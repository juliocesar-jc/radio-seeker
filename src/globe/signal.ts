import type { Feature } from 'geojson';
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibre } from 'maplibre-gl';

interface Point {
  lat: number;
  lon: number;
}

export const SIGNAL = 'signal';
const STEPS = 96;
const RAD = Math.PI / 180;

/** Shortest path over the sphere, with longitudes unwrapped so it never jumps at the date line. */
export function greatCircle(from: Point, to: Point, steps = STEPS): [lon: number, lat: number][] {
  const vector = ({ lat, lon }: Point) => [
    Math.cos(lat * RAD) * Math.cos(lon * RAD),
    Math.cos(lat * RAD) * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
  ];
  const a = vector(from);
  const b = vector(to);
  const dot = a.reduce((sum, value, i) => sum + value * (b[i] ?? 0), 0);
  const angle = Math.acos(Math.min(1, Math.max(-1, dot)));
  if (angle < 1e-4) return [];
  let previous = from.lon;
  return Array.from({ length: steps + 1 }, (_, step) => {
    const t = step / steps;
    const wa = Math.sin((1 - t) * angle) / Math.sin(angle);
    const wb = Math.sin(t * angle) / Math.sin(angle);
    const [x = 0, y = 0, z = 0] = a.map((value, i) => value * wa + (b[i] ?? 0) * wb);
    let lon = Math.atan2(y, x) / RAD;
    while (lon - previous > 180) lon -= 360;
    while (lon - previous < -180) lon += 360;
    previous = lon;
    return [lon, Math.atan2(z, Math.hypot(x, y)) / RAD];
  });
}

const clear = 'rgba(0,0,0,0)';

/** A comet at `t` along the line, fading behind it. */
function comet(t: number, color: string): ExpressionSpecification {
  const head = Math.min(0.998, Math.max(0.002, t));
  const tail = Math.max(0.001, t - 0.45);
  const stops: (number | string)[] = [0, clear];
  if (tail < head) stops.push(tail, clear);
  stops.push(head, tail < head ? color : clear, Math.min(1, head + 0.001), clear);
  return ['interpolate', ['linear'], ['line-progress'], ...stops] as ExpressionSpecification;
}

/** The radio wave leaving one city for the next. Returns how to stop it. */
export function sendSignal(map: MapLibre, from: Point, to: Point, color: string): () => void {
  const line = greatCircle(from, to);
  const source = map.getSource<GeoJSONSource>(SIGNAL);
  if (!line.length || !source) return () => {};
  const feature: Feature = {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: line },
  };
  source.setData(feature);
  const [first = [0, 0], last = [0, 0]] = [line[0], line.at(-1)];
  const reach = Math.min(1, Math.hypot(last[0] - first[0], last[1] - first[1]) / 120);
  const duration = 700 + reach * 900;
  const start = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const linear = Math.min(1, (now - start) / duration);
    // The head arrives, then the tail catches up.
    const t = (1 - (1 - linear) ** 2.2) * 1.45;
    if (!map.getLayer(SIGNAL)) return;
    map.setPaintProperty(SIGNAL, 'line-gradient', comet(t, color));
    if (linear < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(frame);
    if (map.getLayer(SIGNAL)) map.setPaintProperty(SIGNAL, 'line-gradient', comet(2, color));
  };
}
