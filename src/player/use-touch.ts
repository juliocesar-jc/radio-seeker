import { useEffect } from 'react';
import { feel } from '@/lib/haptics';
import { useLibrary } from '@/library/store';
import { usePlayer } from './store';

/** What happens in the app, told to the hand that holds it. */
export function useTouch() {
  useEffect(() => {
    const leavePlayer = usePlayer.subscribe((now, before) => {
      if (now.status !== before.status) {
        if (now.status === 'playing' && before.status === 'connecting') feel('lock');
        // With other stations to try by itself, there is nothing to worry anyone about.
        if (now.status === 'failed' && !now.detours) feel('fail');
      }
      if (now.sleepAt !== before.sleepAt || now.alarm !== before.alarm) feel('select');
      if (now.expanded !== before.expanded) feel('select');
      if (now.volume !== before.volume && (now.volume === 0 || now.volume === 1)) feel('notch');
    });
    const leaveLibrary = useLibrary.subscribe((now, before) => {
      if (now.favorites.length !== before.favorites.length)
        feel(now.favorites.length > before.favorites.length ? 'like' : 'unlike');
      else if (now.presets !== before.presets) feel('select');
    });
    return () => {
      leavePlayer();
      leaveLibrary();
    };
  }, []);
}
