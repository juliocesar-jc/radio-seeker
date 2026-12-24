import type { Map as MapLibre } from 'maplibre-gl';
import { feel } from '@/lib/haptics';
import { type BeaconLook, poseAt } from './beacon';

interface Point {
  lat: number;
  lon: number;
}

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

/** Degrees of the planet covered by each jump between the ground and the ionosphere. */
const HOP_DEGREES = 30;
/** Height of a full jump, as a share of the radius of the planet. */
const CEILING = 0.15;
/** Length of the wave, as a share of the trip. */
const TAIL = 0.5;
const RIPPLE_MS = 620;
const TURN = Math.PI * 2;
const FIELD_OF_VIEW = 36.87;

export const degreesBetween = (a: Point, b: Point) =>
  Math.acos(
    Math.min(
      1,
      Math.sin(a.lat * RAD) * Math.sin(b.lat * RAD) +
        Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((a.lon - b.lon) * RAD),
    ),
  ) / RAD;

export const hopsFor = (degrees: number) =>
  Math.min(6, Math.max(1, Math.round(degrees / HOP_DEGREES)));

/** From the ground, 0, to the ionosphere, 1, and back, once for each hop. */
export const altitude = (share: number, hops: number) => Math.abs(Math.sin(Math.PI * hops * share));

/**
 * Shortwave going from one city to another the way it really does: thrown at the sky, sent back by
 * the ionosphere, bounced by the ground, and again, until it gets there. Drawn on a canvas of its
 * own over the map, which only exists for the trip.
 */
export function sendSignal(
  map: MapLibre,
  from: Point,
  to: Point,
  look: BeaconLook,
): { lasts: number; stop: () => void } {
  const degrees = degreesBetween(from, to);
  const line = greatCircle(from, to);
  const container = map.getContainer();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (degrees < 2 || !line.length || !ctx) return { lasts: 0, stop: () => {} };
  const hops = hopsFor(degrees);
  // Short trips jump low.
  const ceiling = CEILING * Math.min(1, degrees / hops / 24);
  const lasts = 750 + Math.min(1, degrees / 130) * 1350;
  const { clientWidth: width, clientHeight: height } = container;
  const ratio = Math.min(2, devicePixelRatio);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.className = 'pointer-events-none absolute inset-0 size-full';
  container.append(canvas);

  const start = performance.now();
  /** When each touch of the ground or the ionosphere happened. */
  const touched = new Map<number, number>();
  let frame = 0;

  const step = (now: number) => {
    const t = (now - start) / lasts;
    const eased = Math.min(1, t) < 0.5 ? 2 * t * t : 1 - (2 - 2 * Math.min(1, t)) ** 2 / 2;
    // The head arrives, then the tail catches up.
    const head = t < 1 ? eased : 1 + (t - 1) * 1.6;
    if (head > 1 + TAIL && now - Math.max(...touched.values()) > RIPPLE_MS) return canvas.remove();
    frame = requestAnimationFrame(step);

    const centre = map.getCenter();
    const radius = (512 * 2 ** map.getZoom()) / TURN / Math.cos(centre.lat * RAD);
    const camera = height / 2 / Math.tan((FIELD_OF_VIEW * RAD) / 2);
    const horizon = radius / (radius + camera);
    const limb = (camera * radius) / Math.sqrt((radius + camera) ** 2 - radius ** 2);
    const flat = map.getPitch() < 1;

    const at = (share: number) => {
      const position = share * (line.length - 1);
      const i = Math.min(line.length - 2, Math.floor(position));
      const [[lonA, latA], [lonB, latB]] = [line[i] ?? [0, 0], line[i + 1] ?? [0, 0]];
      const mix = position - i;
      const point = { lon: lonA + (lonB - lonA) * mix, lat: latA + (latB - latA) * mix };
      const pose = poseAt(map, point);
      const ground = map.project([point.lon, point.lat]);
      const up = altitude(share, hops) * ceiling;
      const x = ground.x + pose.up[0] * up * radius;
      const y = ground.y + pose.up[1] * up * radius;
      const facing = Math.cos(degreesBetween(point, { lat: centre.lat, lon: centre.lng }) * RAD);
      const seen =
        facing * (1 + up) > horizon ||
        (flat && facing > -0.4 && Math.hypot(x - width / 2, y - height / 2) > limb);
      return { x, y, ground, pose, seen, onGround: facing > horizon };
    };

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';

    const steps = 64;
    const first = Math.max(0, head - TAIL);
    const last = Math.min(1, head);
    let before = first < last ? at(first) : null;
    for (let i = 1; before && i <= steps; i++) {
      const share = first + ((last - first) * i) / steps;
      const here = at(share);
      const strength = Math.max(0, 1 - (head - share) / TAIL) ** 1.6;
      const stroke = (color: string, alpha: number, thick: number, low = false) => {
        if (!before) return;
        ctx.strokeStyle = `rgb(${color} / ${(alpha * strength).toFixed(3)})`;
        ctx.lineWidth = thick;
        ctx.beginPath();
        if (low) {
          ctx.moveTo(before.ground.x, before.ground.y);
          ctx.lineTo(here.ground.x, here.ground.y);
        } else {
          ctx.moveTo(before.x, before.y);
          ctx.lineTo(here.x, here.y);
        }
        ctx.stroke();
      };
      // Its trace on the ground is what tells how high it is.
      if (here.onGround && before.onGround) stroke(look.deep, 0.5, 2, true);
      if (here.seen && before.seen) {
        stroke(look.color, 0.3, 3 + strength * 8);
        stroke(look.color, 1, 1 + strength * 3);
        stroke(look.pale, strength, 0.6 + strength * 1.8);
      }
      before = here;
    }

    // Half a hop between each touch: odd ones are up in the ionosphere.
    for (let k = 1; k <= hops * 2; k++) {
      if (head >= k / (hops * 2) && !touched.has(k)) {
        touched.set(k, now);
        if (k % 2 === 0 && k < hops * 2) feel('tick');
      }
      const age = (now - (touched.get(k) ?? now)) / RIPPLE_MS;
      if (!touched.has(k) || age >= 1) continue;
      const { x, y, pose, seen } = at(k / (hops * 2));
      if (!seen) continue;
      const above = k % 2 === 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(pose.east[0], pose.east[1], pose.north[0], pose.north[1], 0, 0);
      ctx.strokeStyle = `rgb(${above ? look.pale : look.color} / ${((1 - age) ** 1.5 * (above ? 0.7 : 1)).toFixed(3)})`;
      ctx.lineWidth = (above ? 1.4 : 2.4) * (1 - age * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, 3 + (1 - (1 - age) ** 3) * (above ? 16 : 26), 0, TURN);
      ctx.stroke();
      ctx.restore();
    }
  };
  frame = requestAnimationFrame(step);
  return {
    lasts,
    stop: () => {
      cancelAnimationFrame(frame);
      canvas.remove();
    },
  };
}
