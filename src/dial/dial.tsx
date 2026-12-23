import clsx from 'clsx';
import { motion } from 'motion/react';
import { type KeyboardEvent, memo } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { useNow } from '@/lib/use-now';
import { useDial } from './use-dial';

const STEP = 148;
const MINOR = STEP / 8;
/** Notches drawn to each side of the needle: a queue can have hundreds. */
const REACH = 8;

interface DialProps {
  stations: Station[];
  index: number;
  onTune: (station: Station) => void;
  onPass?: (station: Station) => void;
  /** What is playing is not on this band: the needle only points, it does not claim. */
  offAir?: boolean;
  className?: string;
}

/**
 * A tuning band where each notch is a real station. Notches carry the station's local time, so a
 * band sorted from west to east reads as the day moving across the planet.
 */
export function Dial({ stations, index, onTune, onPass, offAir = false, className }: DialProps) {
  const { t } = useI18n();
  const { ref, x, passing } = useDial({
    count: stations.length,
    index,
    step: STEP,
    onTune: (i) => stations[i] && onTune(stations[i]),
    onPass: (i) => stations[i] && onPass?.(stations[i]),
  });

  const first = Math.max(0, passing - REACH);

  const onKeyDown = (event: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, PageUp: -5, PageDown: 5 }[event.key];
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    const next = stations[Math.min(stations.length - 1, Math.max(0, index + move))];
    if (next) onTune(next);
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={t('dial.label')}
      aria-valuemin={1}
      aria-valuemax={Math.max(1, stations.length)}
      aria-valuenow={passing + 1}
      aria-valuetext={stations[passing]?.name}
      onKeyDown={onKeyDown}
      className={clsx(
        'relative h-[92px] cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing',
        '[mask-image:linear-gradient(to_right,transparent,#000_16%,#000_84%,transparent)]',
        className,
      )}
    >
      {/* The bulb behind the glass. */}
      <div
        className="pointer-events-none absolute inset-0 hidden dark:block"
        style={{
          background:
            'radial-gradient(ellipse 210px 80px at 50% 100%, color-mix(in oklab, var(--glow) 26%, transparent), transparent)',
        }}
      />
      <motion.div className="absolute inset-y-0 left-1/2" style={{ x }}>
        <div
          className="absolute bottom-0 h-3 opacity-45"
          style={{
            left: -STEP * 6,
            width: STEP * (stations.length + 11),
            backgroundImage: `repeating-linear-gradient(to right, var(--muted) 0 1px, transparent 1px ${MINOR}px)`,
          }}
        />
        {stations.slice(first, passing + REACH + 1).map((station, i) => (
          <Notch
            key={station.id}
            station={station}
            x={(first + i) * STEP}
            active={first + i === passing}
          />
        ))}
      </motion.div>
      <Needle offAir={offAir} />
    </div>
  );
}

const Notch = memo(function Notch({
  station,
  x,
  active,
}: {
  station: Station;
  x: number;
  active: boolean;
}) {
  const i18n = useI18n();
  const now = useNow();
  const place = station.place;
  return (
    <div
      className={clsx(
        'pointer-events-none absolute inset-y-0 flex flex-col items-center transition-opacity duration-200',
        active ? 'opacity-100' : 'opacity-55',
      )}
      style={{ left: x - STEP / 2 + 4, width: STEP - 8 }}
    >
      <span
        className={clsx(
          'narrow mt-1.5 text-[22px] leading-none transition-colors',
          active ? 'text-tuned' : 'text-muted',
        )}
      >
        {place ? i18n.time(now, place.tz) : '··:··'}
      </span>
      <span className="mt-1 max-w-full truncate text-[13px] leading-tight font-semibold">
        {station.name}
      </span>
      <span className="max-w-full truncate text-[11px] leading-tight text-muted">
        {place ? i18n.place(place) : i18n.country(station.country)}
      </span>
      <span
        className={clsx(
          'mt-auto w-px transition-[height,background-color]',
          active ? 'h-0' : 'h-5 bg-muted',
        )}
      />
    </div>
  );
});

function Needle({ offAir }: { offAir: boolean }) {
  return (
    <div
      className={clsx(
        'transition-colors duration-300',
        offAir ? 'bg-muted' : 'bg-needle',
        'pointer-events-none absolute bottom-0 left-1/2 h-7 w-[3px] -translate-x-1/2 rounded-t-full',
      )}
    />
  );
}
