import { useEffect } from 'react';

/** The screen stays on while this is mounted. Browsers drop the lock when the tab is hidden. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let left = false;
    const hold = async () => {
      if (document.hidden) return;
      try {
        lock = await navigator.wakeLock?.request('screen');
        if (left) void lock?.release();
      } catch {
        // Low battery, or not allowed: everything else works the same.
      }
    };
    void hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      left = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
}
