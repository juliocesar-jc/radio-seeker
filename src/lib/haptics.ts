import { useSettings } from '@/settings/store';

/**
 * What each event feels like, in milliseconds on and off. Under 10 ms many motors do not even start,
 * and the web cannot choose how strong it is, so strength is told by length.
 */
const FEELINGS = {
  /** One more notch of a wheel. */
  tick: [10],
  /** A notch that means something more: sunrise, sunset, the end of the band. */
  notch: [18],
  select: [14],
  /** A drawer that will stay where it is let go. */
  edge: [22],
  /** The needle finds the station: two steps, the second one firm. */
  lock: [12, 55, 26],
  /** A heartbeat. */
  like: [16, 90, 30],
  unlike: [12],
  /** The tower stands: a rumble that fades out. */
  land: [34, 28, 20, 34, 14, 42, 10],
  fail: [45, 70, 45],
} satisfies Record<string, number[]>;

export type Feeling = keyof typeof FEELINGS;

/** A new vibration cuts the one before, so a small one must not interrupt a bigger one. */
const WEIGHT: Record<Feeling | 'beat' | 'whirl', number> = {
  beat: 0,
  tick: 1,
  notch: 2,
  select: 2,
  edge: 2,
  unlike: 2,
  lock: 3,
  like: 3,
  whirl: 3,
  land: 4,
  fail: 5,
};
/** Notches closer than this melt into a buzz. */
const NOTCH_GAP = 32;

let busyUntil = 0;
let weight = 0;
let lastTick = 0;

export const canVibrate = () =>
  typeof navigator !== 'undefined' &&
  'vibrate' in navigator &&
  matchMedia('(pointer: coarse)').matches;

function play(pattern: number[], how: number): boolean {
  if (useSettings.getState().touch === 'off' || !canVibrate() || document.hidden) return false;
  const now = performance.now();
  if (now < busyUntil && how < weight) return false;
  busyUntil = now + pattern.reduce((sum, ms) => sum + ms, 0);
  weight = how;
  return navigator.vibrate(pattern);
}

export function feel(feeling: Feeling) {
  if (feeling === 'tick') {
    const now = performance.now();
    if (now - lastTick < NOTCH_GAP) return;
    lastTick = now;
  }
  play(FEELINGS[feeling], WEIGHT[feeling]);
}

/**
 * The globe spinning past the finger like a wheel of fortune: a click every `every` degrees, at the
 * very moment each one goes by, so they come faster and then slow down.
 */
export function whirlPattern(turn: number, ms: number, every = 30): number[] {
  // The way back from the easing of the spin: when a share of the turn is done.
  const when = (share: number) =>
    ms * (share < 0.5 ? Math.sqrt(share / 2) : 1 - Math.sqrt((1 - share) / 2));
  const pattern: number[] = [];
  let last = 0;
  for (let degrees = every; degrees < turn; degrees += every) {
    const at = when(degrees / turn);
    const share = degrees / turn;
    const click = Math.round(8 + 8 * Math.abs(share - 0.5) * 2);
    if (at - last < NOTCH_GAP) continue;
    // A pattern starts with a vibration: an empty one lets the first pause in.
    if (!pattern.length) pattern.push(0);
    pattern.push(Math.round(at - last), click);
    last = at + click;
  }
  return pattern;
}

export const feelWhirl = (turn: number, ms: number) => play(whirlPattern(turn, ms), WEIGHT.whirl);

/** Follows the bass and answers when a beat starts, never while the last one still sounds. */
export function beatFinder(gap = 210) {
  let average = 0;
  let last = Number.NEGATIVE_INFINITY;
  let above = false;
  /** Strength of the beat that starts now, from 0 to 1, or 0. */
  return (bass: number, now: number): number => {
    const rise = bass - average;
    average += rise * (rise > 0 ? 0.08 : 0.04);
    const strong = bass > 0.16 && rise > 0.09 + average * 0.12;
    const starts = strong && !above && now - last > gap;
    above = strong;
    if (!starts) return 0;
    last = now;
    return Math.min(1, rise * 2.2);
  };
}

export const feelBeat = (strength: number) =>
  useSettings.getState().touch === 'beat' && play([Math.round(12 + strength * 22)], WEIGHT.beat);
