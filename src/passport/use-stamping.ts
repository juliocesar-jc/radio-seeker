import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useI18n } from '@/i18n';
import { feel } from '@/lib/haptics';
import { usePlayer } from '@/player/store';
import { showToast } from '@/ui/toast';
import { listened } from './passport';

/** Often enough to miss little, rarely enough not to write to storage all the time. */
const EVERY = 20;

/** Counts the time each station is really heard. It never leaves this device. */
export function useStamping() {
  const { t, country } = useI18n();
  const navigate = useNavigate();
  const id = usePlayer((s) => (s.status === 'playing' ? s.station?.id : undefined));
  useEffect(() => {
    if (!id) return;
    const timer = setInterval(() => {
      const { station, muted } = usePlayer.getState();
      if (!station || muted) return;
      const stamp = listened(station, EVERY, new Date());
      if (!stamp) return;
      feel('land');
      showToast(t('passport.new', { country: country(stamp.country) }), [
        { label: t('passport.see'), onClick: () => void navigate({ to: '/passport' }) },
      ]);
    }, EVERY * 1000);
    return () => clearInterval(timer);
  }, [id, t, country, navigate]);
}
