import type { Map as MapLibre } from 'maplibre-gl';
import { drawTower, standing, TOWER_TOP } from './tower';

export type Signal = 'on' | 'seeking' | 'off';

interface Point {
  lat: number;
  lon: number;
}

/** Screen directions of the ground at a place: east, north and straight up. Length 1 is face on. */
export interface Pose {
  east: [x: number, y: number];
  north: [x: number, y: number];
  up: [x: number, y: number];
}

export const BEACON_PX = 260;
const RAD = Math.PI / 180;
const STEP = 0.2;
const TURN = Math.PI * 2;

/**
 * How the ground at a place is turned towards the screen. Two directions are measured on the map;
 * the third follows, because the three are at right angles, and it leans away from the centre of
 * the planet.
 */
export function poseAt(map: MapLibre, { lat, lon }: Point): Pose {
  const radius = (512 * 2 ** map.getZoom()) / TURN / Math.cos(map.getCenter().lat * RAD);
  const at = map.project([lon, lat]);
  const side = lat > 80 ? -1 : 1;
  const arc = radius * STEP * RAD;
  const direction = (to: { x: number; y: number }, sign = 1): [number, number] => {
    const [x, y] = [((to.x - at.x) / arc) * sign, ((to.y - at.y) / arc) * sign];
    const length = Math.max(1, Math.hypot(x, y));
    return [x / length, y / length];
  };
  const east = direction(map.project([lon + STEP / Math.cos(lat * RAD), lat]));
  const north = direction(map.project([lon, lat + STEP * side]), side);
  const { clientWidth, clientHeight } = map.getContainer();
  const x = at.x - clientWidth / 2;
  const y = at.y - clientHeight / 2 - radius * Math.sin(map.getPitch() * RAD);
  // Seen whole, the three directions add up to the two dimensions of the screen.
  const rest = Math.sqrt(Math.max(0, 2 - Math.hypot(...east) ** 2 - Math.hypot(...north) ** 2));
  const length = Math.min(1, rest) / Math.max(1, Math.hypot(x, y));
  return { east, north, up: [x * length, y * length] };
}

export interface BeaconLook {
  /** `r g b` of the station's light. */
  color: string;
  /** `r g b` of its lit side. */
  bright: string;
  /** `r g b` of its dark side. */
  deep: string;
  /** `r g b` of the bands of the tower that are not painted. */
  pale: string;
  /** `r g b` of the land around it, by day and by night. */
  ground: readonly [day: string, night: string];
}

const rgba = (color: string, alpha: number) => `rgb(${color} / ${Math.max(0, alpha).toFixed(3)})`;

/** Between two `r g b`. */
const mix = (from: string, to: string, share: number) => {
  const end = to.split(' ').map(Number);
  return from
    .split(' ')
    .map((part, i) => Math.round(+part + ((end[i] ?? 0) - +part) * share))
    .join(' ');
};

/** The tower lands, and the ground feels it: two rings that run away from its feet. */
function shockwave(
  ctx: CanvasRenderingContext2D,
  { east, north }: Pose,
  look: BeaconLook,
  built: number,
) {
  ctx.save();
  ctx.translate(BEACON_PX / 2, BEACON_PX / 2);
  ctx.transform(east[0], east[1], north[0], north[1], 0, 0);
  for (const late of [0, 0.16]) {
    const t = Math.min(1, Math.max(0, (built - late) / 0.7));
    if (!t || t === 1) continue;
    ctx.strokeStyle = rgba(late ? look.pale : look.color, (1 - t) ** 1.4 * (late ? 0.6 : 1));
    ctx.lineWidth = (late ? 2 : 5) * (1 - t) + 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, 6 + (1 - (1 - t) ** 3) * (BEACON_PX / 2 - 12), 0, TURN);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * The station on air: a radio tower standing on the planet, sending its waves over the ground.
 * Drawn on a small canvas of its own, so its movement never makes the map draw again.
 */
export function drawBeacon(
  ctx: CanvasRenderingContext2D,
  pose: Pose,
  look: BeaconLook,
  {
    signal,
    level,
    time,
    scale,
    built = 1,
    night = 1,
  }: {
    signal: Signal;
    level: number;
    time: number;
    scale: number;
    /** From 0, only the ground, to 1. */
    built?: number;
    /** From 0, full day where it stands, to 1. */
    night?: number;
  },
) {
  const { east, north } = pose;
  const ratio = ctx.canvas.width / BEACON_PX;
  const middle = BEACON_PX / 2;
  const on = signal === 'on';
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, BEACON_PX, BEACON_PX);

  // The waves on the ground: one soft surface, with crests that travel outwards.
  const reach = 66 * scale;
  {
    ctx.save();
    ctx.translate(middle, middle);
    ctx.transform(east[0], east[1], north[0], north[1], 0, 0);
    // The lights of a crowded region step back, or the tower would get lost among them.
    const clearing = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * 1.25);
    const land = mix(look.ground[0], look.ground[1], night);
    clearing.addColorStop(0, rgba(land, 0.86 * built));
    clearing.addColorStop(0.5, rgba(land, 0.66 * built));
    clearing.addColorStop(1, rgba(land, 0));
    ctx.fillStyle = clearing;
    ctx.beginPath();
    ctx.arc(0, 0, reach * 1.25, 0, TURN);
    ctx.fill();
    const ground = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    for (let i = 0; i <= 28; i++) {
      const r = i / 28;
      const crest = on ? (0.5 + 0.5 * Math.cos((r * 2.4 - time * 0.62) * TURN)) ** 3 : 0;
      const fade = (1 - r) ** 1.4;
      ground.addColorStop(
        r,
        rgba(look.color, fade * ((on ? 0.2 : 0.3) + crest * (0.34 + level * 0.5))),
      );
    }
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.arc(0, 0, signal === 'off' ? reach * 0.34 : reach * Math.min(1, built * 2.5), 0, TURN);
    ctx.fill();
    ctx.restore();
  }

  // Not there yet: the wave that brings it is still on its way.
  if (built <= 0) return;
  if (built < 1) shockwave(ctx, pose, look, built);

  ctx.save();
  ctx.translate(middle, middle);
  const { side, front, up } = standing(pose);
  // The rings around the light are level with the tower, not with the screen.
  const rings = (back: boolean, [x, y]: [number, number]) => {
    const lit = Math.max(0, (built - 0.9) * 10);
    if (!lit) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(side[0], side[1], front[0], front[1], 0, 0);
    // Where a level ring goes behind the tower: the half that is further from the viewer.
    const far = Math.atan2(-front[2], -side[2]) - Math.PI / 2;
    const from = far + (back ? 0 : Math.PI);
    if (signal === 'seeking') {
      const sweep = time * 5;
      for (let i = 0; i < 14; i++) {
        const angle = sweep - i * 0.16;
        if (Math.sin(angle - far) > 0 !== back) continue;
        ctx.strokeStyle = rgba(look.bright, lit * 0.95 * (1 - i / 14));
        ctx.lineWidth = 2.6 * scale;
        ctx.beginPath();
        ctx.arc(0, 0, 15 * scale, angle - 0.17, angle);
        ctx.stroke();
      }
    }
    if (on)
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.5 + i / 3) % 1;
        ctx.strokeStyle = rgba(
          look.color,
          lit * (1 - t) ** 1.5 * Math.min(1, t * 6) * (0.7 + level),
        );
        ctx.lineWidth = (3 - t * 2) * scale;
        ctx.beginPath();
        ctx.arc(0, 0, (7 + t * (25 + level * 8)) * scale, from, from + Math.PI);
        ctx.stroke();
      }
    ctx.restore();
  };

  const top: [number, number] = [up[0] * TOWER_TOP * scale, up[1] * TOWER_TOP * scale];
  rings(true, top);
  const [x, y] = drawTower(ctx, pose, look, { scale, built });
  const orb = 4.4 * scale * (1 + level * 0.45) * Math.min(1, built * 1.6);
  const off = signal === 'off';
  // Without a signal its light sleeps; looking for one, it blinks like the ones for aeroplanes.
  const awake = off ? 0 : on ? 1 : 0.5 + 0.5 * Math.sin(time * 9);
  const ball = ctx.createRadialGradient(x - orb * 0.36, y - orb * 0.42, orb * 0.05, x, y, orb);
  ball.addColorStop(0, rgba(awake > 0.5 ? '255 255 255' : look.bright, 1));
  ball.addColorStop(0.35, rgba(awake > 0.3 ? look.bright : look.color, 1));
  ball.addColorStop(1, rgba(awake > 0.3 ? look.color : look.deep, 1));
  ctx.fillStyle = ball;
  ctx.beginPath();
  ctx.arc(x, y, orb, 0, TURN);
  ctx.fill();
  rings(false, top);
  ctx.restore();
}
