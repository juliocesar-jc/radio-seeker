import clsx from 'clsx';
import type { CSSProperties } from 'react';

type Colors = readonly [zenith: string, horizon: string];

/** Top of the sky and horizon at each hour. White text stays readable on every zenith. */
const SKY: readonly Colors[] = [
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

/** The sky at one hour. Its colours are registered properties, so hours melt into each other. */
export function Sky({
  hour,
  sun,
  className,
}: {
  hour: number;
  /** Centre of the sun or moon, in percent of the picture. */
  sun: { x: number; y: number };
  className?: string;
}) {
  const [zenith, horizon] = SKY[hour] ?? ['#050818', '#141d46'];
  const daylight = hour >= 6 && hour < 18;
  return (
    <div
      aria-hidden="true"
      className={clsx('sky', className)}
      style={
        {
          '--zenith': zenith,
          '--horizon': horizon,
          '--halo': daylight ? 'rgb(255 236 190 / 0.55)' : 'rgb(190 208 255 / 0.2)',
          '--sun-x': `${sun.x}%`,
          '--sun-y': `${sun.y}%`,
        } as CSSProperties
      }
    />
  );
}
