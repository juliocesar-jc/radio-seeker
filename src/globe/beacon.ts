import type { Map as MapLibre } from 'maplibre-gl';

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

export const BEACON_PX = 200;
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
}

const rgba = (color: string, alpha: number) => `rgb(${color} / ${Math.max(0, alpha).toFixed(3)})`;

/**
 * The station on air: a light on a mast standing on the planet, sending its waves over the ground.
 * Drawn on a small canvas of its own, so its movement never makes the map draw again.
 */
export function drawBeacon(
  ctx: CanvasRenderingContext2D,
  pose: Pose,
  look: BeaconLook,
  { signal, level, time, scale }: { signal: Signal; level: number; time: number; scale: number },
) {
  const { east, north, up } = pose;
  const ratio = ctx.canvas.width / BEACON_PX;
  const middle = BEACON_PX / 2;
  const on = signal === 'on';
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, BEACON_PX, BEACON_PX);

  /** Draws in the plane of the ground, `height` above it. */
  const flat = (height: number, draw: () => void) => {
    ctx.save();
    ctx.translate(middle + up[0] * height, middle + up[1] * height);
    ctx.transform(east[0], east[1], north[0], north[1], 0, 0);
    draw();
    ctx.restore();
  };

  // The waves on the ground: one soft surface, with crests that travel outwards.
  const reach = 66 * scale;
  flat(0, () => {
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
    ctx.arc(0, 0, signal === 'off' ? reach * 0.34 : reach, 0, TURN);
    ctx.fill();
  });

  const height = (38 + level * 9) * scale;
  const [topX, topY] = [middle + up[0] * height, middle + up[1] * height];

  // The mast, wider where it stands.
  const length = Math.hypot(up[0], up[1]) * height;
  if (length > 1) {
    const [sideX, sideY] = [(-up[1] * height) / length, (up[0] * height) / length];
    const mast = ctx.createLinearGradient(middle, middle, topX, topY);
    mast.addColorStop(0, rgba(look.deep, 1));
    mast.addColorStop(1, rgba(look.bright, 1));
    ctx.fillStyle = mast;
    ctx.beginPath();
    ctx.moveTo(middle + sideX * 1.9 * scale, middle + sideY * 1.9 * scale);
    ctx.lineTo(topX + sideX * 0.9 * scale, topY + sideY * 0.9 * scale);
    ctx.lineTo(topX - sideX * 0.9 * scale, topY - sideY * 0.9 * scale);
    ctx.lineTo(middle - sideX * 1.9 * scale, middle - sideY * 1.9 * scale);
    ctx.fill();
  }

  const orb = 9 * scale * (1 + level * 0.22);
  // Which half of a level ring is on the far side: the one towards the top of the planet's tilt.
  const far = Math.atan2(up[0] * east[1] - up[1] * east[0], up[1] * north[0] - up[0] * north[1]);
  /** One half of the rings around the light. The far one goes behind it. */
  const rings = (back: boolean) =>
    flat(height, () => {
      const from = far + (back ? 0 : Math.PI);
      if (signal === 'seeking') {
        const sweep = time * 5;
        for (let i = 0; i < 14; i++) {
          const angle = sweep - i * 0.16;
          if (Math.sin(angle - far) > 0 !== back) continue;
          ctx.strokeStyle = rgba(look.bright, 0.95 * (1 - i / 14));
          ctx.lineWidth = 3 * scale;
          ctx.beginPath();
          ctx.arc(0, 0, orb * 1.9, angle - 0.17, angle);
          ctx.stroke();
        }
      }
      if (!on) return;
      for (let i = 0; i < 2; i++) {
        const t = (time * 0.55 + i / 2) % 1;
        ctx.strokeStyle = rgba(look.color, (1 - t) ** 1.5 * Math.min(1, t * 6) * (0.6 + level));
        ctx.lineWidth = (3.4 - t * 2.4) * scale;
        ctx.beginPath();
        ctx.arc(0, 0, orb * (1.25 + t * 2.1), from, from + Math.PI);
        ctx.stroke();
      }
    });

  rings(true);
  const off = signal === 'off';
  const ball = ctx.createRadialGradient(
    topX - orb * 0.36,
    topY - orb * 0.42,
    orb * 0.05,
    topX,
    topY,
    orb,
  );
  ball.addColorStop(0, off ? rgba(look.bright, 1) : 'rgb(255 255 255)');
  ball.addColorStop(0.28, rgba(look.bright, 1));
  ball.addColorStop(0.68, rgba(off ? look.deep : look.color, 1));
  ball.addColorStop(1, rgba(look.deep, 1));
  ctx.fillStyle = ball;
  ctx.beginPath();
  ctx.arc(topX, topY, orb, 0, TURN);
  ctx.fill();
  rings(false);
}
