import { X } from '@phosphor-icons/react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { useBackToClose } from '@/lib/use-back-to-close';
import { Button, IconButton } from '@/ui/button';
import { showToast } from '@/ui/toast';
import { nextTime } from './alarm';
import { prepareAudio, usePlayer } from './store';

export function AlarmDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  const station = usePlayer((s) => s.station);
  const alarm = usePlayer((s) => s.alarm);
  const setAlarm = usePlayer((s) => s.setAlarm);
  const [clock, setClock] = useState('07:00');
  const [days, setDays] = useState<number[]>([]);
  useBackToClose(open, onClose);
  const waking = alarm?.station ?? station;
  if (!waking) return null;
  const at = nextTime(clock, new Date(), days);
  const toggleDay = (day: number) =>
    setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day]);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil fixed inset-0 z-70" />
        <Dialog.Content
          aria-describedby={undefined}
          className="rise fixed inset-x-3 top-1/2 z-70 mx-auto max-w-sm -translate-y-1/2 rounded-3xl border border-line bg-surface p-6 outline-none"
        >
          <Dialog.Close asChild>
            <IconButton label={t('common.close')} className="absolute top-3 right-3">
              <X weight="bold" />
            </IconButton>
          </Dialog.Close>
          <Dialog.Title className="wide pr-10 text-xl leading-tight">
            {t('alarm.title')}
          </Dialog.Title>
          <p className="mt-2 text-[15px] text-pretty text-muted">
            {t('alarm.hint', { name: waking.name })}
          </p>
          {alarm ? (
            <>
              <p className="narrow mt-5 text-6xl leading-none">{i18n.time(new Date(alarm.at))}</p>
              {alarm.days && (
                <p className="mt-2 font-semibold">
                  {i18n.weekdays
                    .filter(({ day }) => alarm.days?.includes(day))
                    .map(({ long }) => long)
                    .join(', ')}
                </p>
              )}
            </>
          ) : (
            <>
              <input
                type="time"
                value={clock}
                aria-label={t('alarm.time')}
                onChange={(event) => setClock(event.target.value)}
                className="narrow mt-5 w-full rounded-2xl border border-line-strong bg-bg px-4 py-2 text-5xl leading-tight"
              />
              <fieldset className="mt-4">
                <legend className="mb-2 text-[13px] text-muted">{t('alarm.days')}</legend>
                <div className="flex justify-between">
                  {i18n.weekdays.map(({ day, narrow, long }) => (
                    <button
                      key={day}
                      type="button"
                      aria-label={long}
                      aria-pressed={days.includes(day)}
                      onClick={() => toggleDay(day)}
                      className="size-11 rounded-full border border-line-strong text-[15px] font-semibold transition-[background-color,color,transform] active:scale-96 aria-pressed:border-transparent aria-pressed:bg-text aria-pressed:text-bg"
                    >
                      {narrow}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <Button
            kind="solid"
            className="mt-5 h-13 w-full"
            disabled={!alarm && at === null}
            onClick={() => {
              if (alarm || at === null) setAlarm(null);
              else {
                // Inside the gesture: later there will be no one to press anything.
                prepareAudio();
                setAlarm({ at, station: waking, ...(days.length && { clock, days }) });
                showToast(t('alarm.done', { time: i18n.time(new Date(at)) }), [], { kind: 'done' });
              }
              onClose();
            }}
          >
            {t(alarm ? 'alarm.off' : 'alarm.set')}
          </Button>
          <p className="mt-4 text-[13px] text-pretty text-faint">{t('alarm.keepOpen')}</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
