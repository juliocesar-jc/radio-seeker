import { type CSSProperties, useRef } from 'react';
import { usePlayer } from '@/player/store';

const SWEEP = 240;
const TICKS = 61;
const PULL = 48;

/**
 * The gauge of the dashboard: the needle points at the station among the ones it goes through. A
 * swipe anywhere on it goes to the next, so there is nothing small to aim at.
 */
export function Gauge({ children }: { children: React.ReactNode }) {
  const queue = usePlayer((s) => s.queue);
  const id = usePlayer((s) => s.station?.id);
  const status = usePlayer((s) => s.status);
  const from = useRef<number | null>(null);
  const at = Math.max(
    0,
    queue.findIndex((s) => s.id === id),
  );
  const share = queue.length > 1 ? at / (queue.length - 1) : 0.5;
  return (
    <div
      className="gauge"
      data-status={status}
      style={{ '--needle': `${(share - 0.5) * SWEEP}deg` } as CSSProperties}
      onPointerDown={({ clientX }) => {
        from.current = clientX;
      }}
      onPointerUp={({ clientX }) => {
        const moved = clientX - (from.current ?? clientX);
        from.current = null;
        if (Math.abs(moved) > PULL) usePlayer.getState().skip(moved < 0 ? 1 : -1);
      }}
    >
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {Array.from({ length: TICKS }, (_, i) => {
          const long = i % 10 === 0;
          return (
            <line
              // biome-ignore lint/suspicious/noArrayIndexKey: a tick is its place on the gauge.
              key={i}
              x1="100"
              x2="100"
              y1="6"
              y2={long ? 19 : 13}
              className={long ? 'gauge-long' : 'gauge-tick'}
              transform={`rotate(${(i / (TICKS - 1) - 0.5) * SWEEP} 100 100)`}
            />
          );
        })}
        <g className="gauge-needle">
          <line x1="100" x2="100" y1="4" y2="34" />
        </g>
      </svg>
      <div className="absolute inset-[21%]">{children}</div>
    </div>
  );
}
