import { type CSSProperties, useId } from 'react';
import { useI18n } from '@/i18n';
import { hash } from '@/lib/hash';
import type { Stamp as StampData } from './passport';

/** Hues an ink pad comes in. */
const INKS = [25, 255, 145, 300, 200, 350, 60, 275];

/** Every country has its own stamp: shape, ink and angle come from its code. */
export function Stamp({ stamp, order }: { stamp: StampData; order: number }) {
  const i18n = useI18n();
  const seed = hash(stamp.country + stamp.country);
  const name = i18n.country(stamp.country);
  const date = new Date(stamp.at);
  const kind = (seed >>> 11) % 4;
  const path = useId();
  const upper = name.toLocaleUpperCase();
  return (
    <li
      className="stamp"
      style={
        {
          '--ink': INKS[(seed >>> 3) % INKS.length],
          '--lean': `${((seed >>> 7) % 15) - 7}deg`,
          '--order': Math.min(order, 24),
        } as CSSProperties
      }
    >
      <svg viewBox="0 0 120 120" role="img" aria-label={`${name}, ${i18n.date(date)}`}>
        <g fill="none" stroke="currentColor" strokeWidth="3">
          {kind === 0 && (
            <>
              <circle cx="60" cy="60" r="55" />
              <circle cx="60" cy="60" r="37" strokeWidth="1.5" />
            </>
          )}
          {kind === 1 && (
            <>
              <rect x="6" y="24" width="108" height="72" rx="8" />
              <rect x="11" y="29" width="98" height="62" rx="5" strokeWidth="1.2" />
            </>
          )}
          {kind === 2 && (
            <>
              <path d="M33 10H87L114 60L87 110H33L6 60Z" strokeLinejoin="round" />
              <path d="M36 16H84L107 60L84 104H36L13 60Z" strokeWidth="1.2" />
            </>
          )}
          {kind === 3 && (
            <>
              <ellipse cx="60" cy="60" rx="56" ry="40" />
              <ellipse cx="60" cy="60" rx="51" ry="35" strokeWidth="1.2" />
            </>
          )}
        </g>
        {kind === 0 ? (
          <>
            <path id={path} d="M60 60m-43 0a43 43 0 1 1 86 0" fill="none" />
            <text className="stamp-name" fontSize={Math.min(12, 118 / upper.length)}>
              <textPath href={`#${path}`} startOffset="50%" textAnchor="middle">
                {upper}
              </textPath>
            </text>
          </>
        ) : (
          <text
            x="60"
            y="51"
            className="stamp-name"
            textAnchor="middle"
            fontSize={Math.min(15, (kind === 1 ? 126 : 104) / upper.length)}
          >
            {upper}
          </text>
        )}
        <text x="60" y="67" className="stamp-date" textAnchor="middle" fontSize="13">
          {i18n.shortDate(date)}
        </text>
        {stamp.city && (
          <text
            x="60"
            y="80"
            className="stamp-city"
            textAnchor="middle"
            fontSize={Math.min(8.5, 96 / stamp.city.length)}
          >
            {i18n.place({ name: stamp.city, country: stamp.country })}
          </text>
        )}
      </svg>
    </li>
  );
}
