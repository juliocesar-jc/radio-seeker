import { useLocation, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useI18n } from '@/i18n';
import { feel } from '@/lib/haptics';
import { usePlayer } from '@/player/store';
import { showToast } from '@/ui/toast';
import { useFreshStamp } from './fresh';
import { listened } from './passport';

/** Often enough to miss little, rarely enough not to write to storage all the time. */
const EVERY = 20;

/** Counts the time each station is really heard. It never leaves this device. */
export function useStamping() {
  const { t, country } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    if (/^\/(library|passport)\b/.test(pathname)) useFreshStamp.setState({ country: null });
  }, [pathname]);
  const id = usePlayer((s) => (s.status === 'playing' ? s.station?.id : undefined));
  useEffect(() => {
    if (!id) return;
    const timer = setInterval(() => {
      const { station, muted } = usePlayer.getState();
      if (!station || muted) return;
      const stamp = listened(station, EVERY, new Date());
      if (!stamp) return;
      feel('land');
      useFreshStamp.setState({ country: stamp.country });
      showToast(
        t('passport.new', { country: country(stamp.country) }),
        [{ label: t('passport.see'), onClick: () => void navigate({ to: '/passport' }) }],
        // Short: the flag stays on the library.
        { flag: stamp.country, about: 'library', lasts: 5000 },
      );
    }, EVERY * 1000);
    return () => clearInterval(timer);
  }, [id, t, country, navigate]);
}
