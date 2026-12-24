import type { Pose } from './beacon';

type Vector = [x: number, y: number, z: number];

export interface TowerLook {
  /** `r g b` of the painted bands. */
  color: string;
  /** `r g b` of the bands in between. */
  pale: string;
  /** `r g b` of whatever faces away from the light. */
  deep: string;
}

/** Height of the light, in the units everything here is measured in. */
export const TOWER_TOP = 64;
/** Where the lattice ends and the bare antenna starts. */
const SHOULDER = 47;
const FEET = 11.5;
const NECK = 1.7;
/** Heights of the platforms between the ground and the shoulder. */
const FLOORS = [0, 14, 26, 37, SHOULDER];
/** Never seen from straight above, where a tower is only a square. */
const LEAST_LEAN = 0.62;
/** Towards the light: from the upper left, in front. */
const LIGHT: Vector = [-0.5, -0.55, 0.67];

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vector): Vector => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** Half the width of the tower at a height: feet apart, and a waist that closes like a curve. */
const halfWidth = (height: number) => {
  const t = Math.min(1, height / SHOULDER);
  return NECK + (FEET - NECK) * (1 - t) ** 1.7;
};

/**
 * The three directions of the tower in the space of the screen, `z` towards the viewer. It stands
 * as the ground tells it to, but always leans enough to be seen from the side.
 */
export function standing({ east, up }: Pose): { side: Vector; front: Vector; up: Vector } {
  const missing = Math.max(0, LEAST_LEAN - Math.hypot(...up));
  const [x, y] = [up[0], up[1] - missing];
  const lean = Math.min(1, Math.hypot(x, y));
  const scale = lean / Math.max(lean, Math.hypot(x, y));
  const top: Vector = [x * scale, y * scale, Math.sqrt(1 - lean * lean)];
  // A quarter of a turn from the compass, so two faces are seen and not one.
  const flat: Vector = [east[0], east[1], Math.sqrt(Math.max(0, 1 - Math.hypot(...east) ** 2))];
  const along = dot(flat, top);
  const side = unit([flat[0] - top[0] * along, flat[1] - top[1] * along, flat[2] - top[2] * along]);
  return { side, front: cross(top, side), up: top };
}

const rgb = (color: string, alpha = 1) => `rgb(${color} / ${alpha.toFixed(3)})`;
const mix = (a: string, b: string, t: number) => {
  const [from, to] = [a.split(' ').map(Number), b.split(' ').map(Number)];
  return from.map((value, i) => Math.round(value + ((to[i] ?? 0) - value) * t)).join(' ');
};

/** Overshoots a little before it settles. */
const spring = (t: number) => (t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(7.5 * t));

const TURNED = Math.PI / 4 + 0.32;

/**
 * A lattice radio tower on four legs, standing at the origin of `ctx`. `built` goes from 0, only
 * the ground, to 1: each floor rises out of the one below. Returns where its light is.
 */
export function drawTower(
  ctx: CanvasRenderingContext2D,
  pose: Pose,
  look: TowerLook,
  { scale, built }: { scale: number; built: number },
): [x: number, y: number] {
  const { side, front, up } = standing(pose);
  const place = (x: number, y: number, height: number): [number, number] => [
    (side[0] * x + front[0] * y + up[0] * height) * scale,
    (side[1] * x + front[1] * y + up[1] * height) * scale,
  ];
  /** How high something meant to be at `height` is by now. */
  const risen = (height: number) => {
    const late = (height / TOWER_TOP) * 0.55;
    return height * Math.max(0, spring(Math.min(1, Math.max(0, (built - late) / 0.45))));
  };
  const corner = (leg: number, height: number) => {
    const angle = TURNED + (leg * Math.PI) / 2;
    const away = halfWidth(height) * Math.SQRT2;
    return place(Math.cos(angle) * away, Math.sin(angle) * away, risen(height));
  };

  // The face between two legs. The ones that look away are drawn first, and darker.
  const faces = [0, 1, 2, 3]
    .map((leg) => {
      const angle = TURNED + ((leg + 0.5) * Math.PI) / 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const normal = unit([
        side[0] * c + front[0] * s,
        side[1] * c + front[1] * s,
        side[2] * c + front[2] * s,
      ]);
      return { leg, near: normal[2] > 0, light: 0.5 + 0.5 * dot(normal, LIGHT), depth: normal[2] };
    })
    .sort((a, b) => a.depth - b.depth);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const { leg, near, light } of faces) {
    for (let floor = 0; floor < FLOORS.length - 1; floor++) {
      const [low = 0, high = 0] = [FLOORS[floor], FLOORS[floor + 1]];
      const [a, b] = [corner(leg, low), corner(leg + 1, low)];
      const [c, d] = [corner(leg, high), corner(leg + 1, high)];
      const paint = mix(
        look.deep,
        floor % 2 ? look.pale : look.color,
        near ? 0.35 + light * 0.65 : 0.22,
      );
      if (near) {
        ctx.fillStyle = rgb(paint, 0.2);
        ctx.beginPath();
        ctx.moveTo(...a);
        ctx.lineTo(...b);
        ctx.lineTo(...d);
        ctx.lineTo(...c);
        ctx.fill();
      }
      ctx.strokeStyle = rgb(paint, near ? 1 : 0.85);
      ctx.lineWidth = (near ? 1.05 : 0.8) * scale;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...d);
      ctx.moveTo(...b);
      ctx.lineTo(...c);
      ctx.moveTo(...c);
      ctx.lineTo(...d);
      ctx.stroke();
      ctx.lineWidth = (near ? 2.5 - floor * 0.3 : 1.5) * scale;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...c);
      ctx.moveTo(...b);
      ctx.lineTo(...d);
      ctx.stroke();
    }
  }

  const shoulder = place(0, 0, risen(SHOULDER));
  const top = place(0, 0, Math.max(risen(SHOULDER), risen(TOWER_TOP)));
  if (risen(TOWER_TOP) <= risen(SHOULDER)) return top;
  ctx.strokeStyle = rgb(look.pale);
  ctx.lineWidth = 2.1 * scale;
  ctx.beginPath();
  ctx.moveTo(...shoulder);
  ctx.lineTo(...top);
  ctx.stroke();
  // The arms that send the signal, one across the other.
  ctx.strokeStyle = rgb(look.color);
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  for (const [height, length] of [
    [51, 5],
    [56, 3.6],
  ] as const) {
    ctx.moveTo(...place(-length, 0, risen(height)));
    ctx.lineTo(...place(length, 0, risen(height)));
    ctx.moveTo(...place(0, -length, risen(height)));
    ctx.lineTo(...place(0, length, risen(height)));
  }
  ctx.stroke();
  return top;
}
