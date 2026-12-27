import { BellSlash } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { useI18n } from '@/i18n';
import { showToast } from '@/ui/toast';
import { ALARM_KEY, keptAlarm } from './alarm';
import { prepareAudio, usePlayer } from './store';

/** Picks up the alarm set before a reload, or in another tab. */
export function useKeptAlarm() {
  const { t, time } = useI18n();

  // biome-ignore lint/correctness/useExhaustiveDependencies: once per visit.
  useEffect(() => {
    const alarm = keptAlarm(Date.now());
    if (!alarm) return;
    const { setAlarm } = usePlayer.getState();
    setAlarm(alarm);
    // The browser forgot that this page may play, and one touch anywhere tells it again.
    const gestures = ['pointerdown', 'keydown'] as const;
    const ready = () => {
      for (const type of gestures) window.removeEventListener(type, ready);
      if (usePlayer.getState().alarm) prepareAudio();
    };
    for (const type of gestures) window.addEventListener(type, ready);
    showToast(
      t('alarm.kept', { time: time(new Date(alarm.at)) }),
      [
        { label: t('alarm.confirm'), onClick: () => {} },
        { label: t('alarm.off'), onClick: () => setAlarm(null), icon: BellSlash },
      ],
      { lasts: 9000 },
    );
    return () => {
      for (const type of gestures) window.removeEventListener(type, ready);
    };
  }, []);

  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key !== ALARM_KEY) return;
      const theirs = keptAlarm(Date.now());
      const { alarm, setAlarm } = usePlayer.getState();
      // Taken by a tab that is ringing it: this one finds out by itself when it tries.
      if (!theirs && alarm && alarm.at <= Date.now()) return;
      if (theirs?.at !== alarm?.at) setAlarm(theirs);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
}
