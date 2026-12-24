import clsx from 'clsx';
import { hash } from '@/lib/hash';
import { perceptualHue } from '@/lib/hue';

export const tapeHue = (name: string) => perceptualHue(hash(name) % 360);

const TEETH = [0, 60, 120, 180, 240, 300];

/** A tape with its name written on the label. The more stations on it, the thicker the left reel. */
export function Cassette({
  name,
  count,
  playing = false,
  className,
}: {
  name: string;
  count: number;
  playing?: boolean;
  className?: string;
}) {
  const hue = tapeHue(name);
  const wound = 15 + Math.min(1, count / 24) * 11;
  return (
    <svg
      viewBox="0 0 160 100"
      aria-hidden="true"
      className={clsx('cassette block w-full', playing && 'is-playing', className)}
      style={{ '--hue': hue } as React.CSSProperties}
    >
      <rect className="cassette-shell" width="160" height="100" rx="9" />
      <path className="cassette-foot" d="M34 100 L41 80 H119 L126 100 Z" />
      <rect className="cassette-label" x="9" y="9" width="142" height="65" rx="5" />
      <path className="cassette-band" d="M9 58 H151 V69 a5 5 0 0 1 -5 5 H14 a5 5 0 0 1 -5 -5 Z" />
      <path className="cassette-line" d="M18 30.5 H142" />
      <rect className="cassette-window" x="38" y="38" width="84" height="28" rx="14" />
      <clipPath id="cassette-window">
        <rect x="38" y="38" width="84" height="28" rx="14" />
      </clipPath>
      <g clipPath="url(#cassette-window)">
        <circle className="cassette-tape" cx="55" cy="52" r={wound} />
        <circle className="cassette-tape" cx="105" cy="52" r={41 - wound} />
      </g>
      {[55, 105].map((x) => (
        <g key={x} className="cassette-reel" style={{ transformOrigin: `${x}px 52px` }}>
          <circle className="cassette-hub" cx={x} cy="52" r="9" />
          {TEETH.map((turn) => (
            <rect
              key={turn}
              className="cassette-tooth"
              x={x - 1.1}
              y="44.6"
              width="2.2"
              height="4"
              rx="0.6"
              transform={`rotate(${turn} ${x} 52)`}
            />
          ))}
        </g>
      ))}
      {[
        [14.5, 85],
        [145.5, 85],
      ].map(([x, y]) => (
        <circle key={x} className="cassette-screw" cx={x} cy={y} r="2.4" />
      ))}
      {[56, 104].map((x) => (
        <circle key={x} className="cassette-hole" cx={x} cy="91" r="3" />
      ))}
      <text className="cassette-name" x="18" y="26">
        {name.length > 20 ? `${name.slice(0, 19)}…` : name}
      </text>
    </svg>
  );
}
