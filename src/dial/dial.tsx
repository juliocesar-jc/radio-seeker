import clsx from 'clsx';
import { type MotionValue, motion, useTransform } from 'motion/react';
import { type KeyboardEvent, memo } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { useNow } from '@/lib/use-now';
import { usePlayer } from '@/player/store';
import { Ticks } from './ticks';
import { useDial } from './use-dial';

const STEP = 148;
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

  const status = usePlayer((s) => s.status);
  const tunedId = usePlayer((s) => s.station?.id);
  const first = Math.max(0, passing - REACH);

  const onKeyDown = (event: KeyboardEvent) => {
    const move = {
      ArrowLeft: -1,
      ArrowRight: 1,
      PageUp: -5,
      PageDown: 5,
      Home: -stations.length,
      End: stations.length,
    }[event.key];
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
        'relative h-[100px] flat:h-[62px] cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing',
        '[mask-image:linear-gradient(to_right,transparent,#000_16%,#000_84%,transparent)]',
        className,
      )}
    >
      <motion.div className="absolute inset-y-0 left-1/2" style={{ x }}>
        {stations.slice(first, passing + REACH + 1).map((station, i) => (
          <Notch
            key={station.id}
            station={station}
            x={(first + i) * STEP}
            band={x}
            active={first + i === passing}
            previous={stations[first + i - 1]}
          />
        ))}
      </motion.div>
      <Ticks x={x} step={STEP} locked={status === 'playing' && !offAir} lockKey={tunedId} />
      <Needle offAir={offAir} seeking={!offAir && status === 'connecting'} />
    </div>
  );
}

const Notch = memo(function Notch({
  station,
  x,
  band,
  active,
  previous,
}: {
  station: Station;
  x: number;
  /** Where the whole band is. */
  band: MotionValue<number>;
  active: boolean;
  previous: Station | undefined;
}) {
  const i18n = useI18n();
  const now = useNow();
  const place = station.place;
  const time = place ? i18n.time(now, place.tz) : '··:··';
  // Seen through a lens over the needle: names grow as they reach it.
  const near = useTransform(band, (at) => Math.max(0, 1 - Math.abs(at + x) / STEP));
  const scale = useTransform(near, (n) => 0.92 + 0.14 * n * n * (3 - 2 * n));
  const opacity = useTransform(near, (n) => 0.62 + 0.38 * n);
  // Neighbours in the same hour would only repeat it.
  const before = previous?.place && i18n.time(now, previous.place.tz);
  return (
    <motion.div
      className="pointer-events-none absolute inset-y-0 flex origin-[50%_35%] flex-col items-center"
      style={{ left: x - STEP / 2 + 4, width: STEP - 8, scale, opacity }}
    >
      <span
        className={clsx(
          'narrow mt-1.5 text-xl flat:hidden leading-none transition-colors',
          active ? 'text-tuned' : before === time ? 'text-transparent' : 'text-muted',
        )}
      >
        {time}
      </span>
      <span className="mt-1 flat:mt-2 max-w-full truncate text-sm leading-tight font-semibold">
        {station.name}
      </span>
      <span className="max-w-full truncate text-xs leading-tight text-muted flat:hidden">
        {place ? i18n.place(place) : i18n.country(station.country)}
      </span>
    </motion.div>
  );
});

function Needle({ offAir, seeking }: { offAir: boolean; seeking: boolean }) {
  return (
    <div
      className={clsx(
        'transition-colors duration-300',
        offAir ? 'bg-muted' : 'bg-needle',
        seeking && 'animate-[seek_.42s_steps(2)_infinite]',
        'pointer-events-none absolute bottom-0 left-1/2 z-10 h-9 flat:h-7 w-[3px] -translate-x-1/2 rounded-t-full',
      )}
    />
  );
}
