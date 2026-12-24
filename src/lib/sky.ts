export type SkyColors = readonly [zenith: string, horizon: string];

/** Top of the sky and horizon at each hour. White text stays readable on every zenith. */
export const SKY: readonly SkyColors[] = [
  ['#050818', '#141d46'],
  ['#050818', '#141d46'],
  ['#050919', '#161f4a'],
  ['#060b20', '#1d2656'],
  ['#0c1438', '#4a3f74'],
  ['#1a2a66', '#c9665f'],
  ['#2c4a92', '#ffab70'],
  ['#2a5ba6', '#ffd9a6'],
  ['#205cae', '#cfe4ee'],
  ['#1a5ab4', '#b5daf2'],
  ['#1757b6', '#a6d4f2'],
  ['#1454b6', '#9ccff2'],
  ['#1252b6', '#98cdf2'],
  ['#1454b6', '#9ccff2'],
  ['#1756b2', '#a8d2ee'],
  ['#1d57ac', '#bcd8e6'],
  ['#27549f', '#e6d8b4'],
  ['#31488c', '#ffbe72'],
  ['#2f3574', '#ff7d50'],
  ['#1b1d55', '#b43e68'],
  ['#0d1238', '#5a2f6c'],
  ['#070c26', '#282a5e'],
  ['#050919', '#1a2350'],
  ['#050818', '#141d46'],
];

export const wrapHour = (hour: number) => ((hour % 24) + 24) % 24;

/** Gradient of one hour, as CSS. */
export function skyGradient(hour: number): string {
  const [zenith, horizon] = SKY[wrapHour(Math.floor(hour))] ?? ['#050818', '#141d46'];
  return `linear-gradient(to bottom in oklab, ${zenith} 30%, color-mix(in oklab, ${zenith} 45%, ${horizon}) 62%, ${horizon} 88%)`;
}

/**
 * Two skies are enough for a whole day: one shows the even hours and lies below, the other the odd
 * ones and fades in and out over it. Each changes picture only while the other hides it.
 *
 * `position` runs from 0 to 24, and the colours of an hour are those of its middle.
 */
export function skyLayers(position: number): { even: number; odd: number; oddness: number } {
  const at = position - 0.5;
  const before = Math.floor(at);
  const mix = at - before;
  const [even, odd] = before % 2 === 0 ? [before, before + 1] : [before + 1, before];
  return { even: wrapHour(even), odd: wrapHour(odd), oddness: before % 2 === 0 ? mix : 1 - mix };
}

export const isDaylight = (position: number) => {
  const hour = wrapHour(position);
  return hour >= 6 && hour < 18;
};

/** 0 to 1: how high the sun stands by day, or the moon by night. */
export function elevation(position: number): number {
  const hour = wrapHour(position);
  const phase = isDaylight(hour) ? (hour - 6) / 12 : wrapHour(hour - 18) / 12;
  return Math.sin(phase * Math.PI);
}

/** 1 in the deep of night, 0 by day. */
export function starlight(position: number): number {
  const hour = wrapHour(position);
  const fromNoon = Math.abs(hour - 12);
  return Math.min(1, Math.max(0, (fromNoon - 6.2) / 1.8));
}

/** Hour of the day at a place, with minutes as a fraction. */
export function hourAt(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(now);
  const value = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return value('hour') + value('minute') / 60;
}
