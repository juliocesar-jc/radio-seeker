import { AnimatePresence, motion } from 'motion/react';
import { Dialog } from 'radix-ui';
import { type CSSProperties, useEffect, useState } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { useBackToClose } from '@/lib/use-back-to-close';
import { useNow } from '@/lib/use-now';
import { useStill } from '@/lib/use-still';
import { useWakeLock } from '@/lib/use-wake-lock';
import type { Track } from '@/player/now-playing';
import { SongLine } from '@/player/song-card';
import { usePlayer } from '@/player/store';
import { TuningText } from '@/player/tuning-text';
import { useSettings } from '@/settings/store';
import { ArtSwitch } from '@/station/art-switch';
import { stationHue } from '@/ui/station-art';
import { RollingClock } from './rolling-clock';
import { leaveStandby, useStandby } from './store';
import { TimeScale } from './time-scale';

/** Then it turns down its own light. */
const DIM_AFTER = 5 * 60_000;
/** A few pixels each minute: nothing stays burnt into the screen. */
const DRIFT = [
  [0, 0],
  [6, 3],
  [10, -2],
  [4, -6],
  [-5, -4],
  [-9, 2],
  [-3, 6],
] as const;

const isNight = (hour: number) => hour >= 22 || hour < 6;

/**
 * The player as an object on the table: always on, with nothing to press. It comes when it is asked
 * for, and by itself when the player is left alone. Any touch brings the player back.
 */
export default function Standby({ track }: { track: Track | null }) {
  const asked = useStandby((s) => s.open);
  const station = usePlayer((s) => s.station);
  const alone = usePlayer((s) => s.expanded && s.status === 'playing');
  const allowed = useSettings((s) => s.standby);
  const left = useStill(
    alone && allowed && !asked,
    // The player is a dialog too.
    () => document.querySelectorAll('[role=dialog],[role=menu]').length > 1,
  );
  const shown = (asked || left) && station !== null;
  useBackToClose(asked && station !== null, leaveStandby);

  // Esc in full screen only tells the page that full screen is over.
  useEffect(() => {
    if (!asked) return;
    const onChange = () => {
      if (!document.fullscreenElement) leaveStandby();
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [asked]);

  return (
    <Dialog.Root open={shown} onOpenChange={(open) => !open && leaveStandby()}>
      <AnimatePresence>
        {shown && (
          <Dialog.Portal forceMount>
            <Dialog.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                (event.currentTarget as HTMLElement).focus();
              }}
            >
              <motion.div
                data-player
                data-standby
                data-theme="dark"
                tabIndex={-1}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.35 } }}
                transition={{ duration: 1.2 }}
                className="standby"
                style={{ '--hue': stationHue(station) } as CSSProperties}
                onClick={leaveStandby}
              >
                <Screen station={station} track={track} />
                {asked && <KeepOn />}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

/** Only for who asked for it: a phone forgotten on the player still goes to sleep. */
function KeepOn() {
  useWakeLock();
  return null;
}

function Screen({ station, track }: { station: Station; track: Track | null }) {
  const i18n = useI18n();
  const { t } = i18n;
  const now = useNow();
  const status = usePlayer((s) => s.status);
  const sleepAt = usePlayer((s) => s.sleepAt);
  const alarm = usePlayer((s) => s.alarm);
  const [entered] = useState(() => Date.now());
  const dim = now.getTime() - entered > DIM_AFTER;
  const [dx, dy] = DRIFT[now.getMinutes() % DRIFT.length] ?? [0, 0];
  const { place } = station;
  const away = place && i18n.time(now, place.tz) !== i18n.time(now);
  const city = place ? i18n.place(place) : i18n.country(station.country);

  return (
    <div
      className="standby-room"
      data-dim={dim || undefined}
      data-night={(dim && isNight(now.getHours())) || undefined}
      data-playing={status === 'playing' || undefined}
    >
      <Dialog.Title className="sr-only">{t('standby.title')}</Dialog.Title>
      <div aria-hidden="true" className="standby-glow">
        <i />
        <i />
      </div>
      <div className="standby-stage" style={{ transform: `translate(${dx}px, ${dy}px)` }}>
        <div className="standby-art">
          <i />
          <i />
          <i />
          <ArtSwitch station={station} large className="size-full rounded-[inherit]" />
        </div>
        <div className="standby-words">
          <RollingClock>{i18n.time(now)}</RollingClock>
          <p className="standby-day">{i18n.day(now)}</p>
          <h2 className="standby-name wide">
            <TuningText tuning={status === 'connecting'}>{station.name}</TuningText>
          </h2>
          <p className="standby-city">
            {away ? t('player.localTime', { time: i18n.time(now, place.tz), place: city }) : city}
          </p>
          <SongLine track={track} className="standby-song" />
        </div>
      </div>
      <TimeScale now={now} sleepAt={sleepAt} alarmAt={alarm ? alarm.at : null} />
      <p className="standby-hint">{t('standby.hint')}</p>
    </div>
  );
}
