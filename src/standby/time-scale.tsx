import { Alarm, MoonStars } from '@phosphor-icons/react';
import { useState } from 'react';
import { useI18n } from '@/i18n';

/** Minutes between marks, and how many hours of them there are on each side. */
const EVERY = 5;
const HOURS = 7;
const PER_HOUR = 60 / EVERY;

/**
 * The day as the scale of a dial: the needle stands still and the hours go by under it. What was
 * set to happen has its own mark, so it can be seen coming.
 */
export function TimeScale({
  now,
  sleepAt,
  alarmAt,
}: {
  now: Date;
  sleepAt: number | null;
  alarmAt: number | null;
}) {
  const i18n = useI18n();
  // The marks never change place: it is the whole scale that moves, once a minute.
  const [start] = useState(() => new Date(now).setMinutes(0, 0, 0));
  const steps = (at: number) => (at - start) / (EVERY * 60_000);
  const at = steps(now.getTime());
  const centre = Math.round(at / PER_HOUR) * PER_HOUR;
  const marks = Array.from(
    { length: HOURS * 2 * PER_HOUR + 1 },
    (_, i) => centre + i - HOURS * PER_HOUR,
  );
  const place = (step: number) => ({ left: `calc(${step} * var(--step))` });
  const seen = (time: number | null): time is number =>
    time !== null && time > now.getTime() && steps(time) < at + HOURS * PER_HOUR;

  return (
    <div className="time-scale" aria-hidden="true">
      <div className="time-marks" style={{ transform: `translateX(calc(${-at} * var(--step)))` }}>
        {marks.map((step) => {
          const whole = step % PER_HOUR === 0;
          return (
            <i
              key={step}
              style={place(step)}
              data-kind={whole ? 'hour' : step % (PER_HOUR / 2) === 0 ? 'half' : undefined}
              data-past={step < at || undefined}
            >
              {whole && <b>{i18n.shortHour(new Date(start + step * EVERY * 60_000).getHours())}</b>}
            </i>
          );
        })}
        {seen(sleepAt) && (
          <span className="time-event" style={place(steps(sleepAt))}>
            <MoonStars weight="fill" />
          </span>
        )}
        {seen(alarmAt) && (
          <span className="time-event" style={place(steps(alarmAt))}>
            <Alarm weight="fill" />
          </span>
        )}
      </div>
      <span className="time-needle" />
    </div>
  );
}
