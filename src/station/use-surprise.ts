import { useLocation, useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { catalog } from '@/catalog/client';
import { flyTo } from '@/globe/focus';
import { useI18n } from '@/i18n';
import { useBroken, withoutBroken } from '@/library/broken';
import { usePlayer } from '@/player/store';
import { showToast } from '@/ui/toast';

const DRAWN = 16;
const DETOURS = 3;

/** Teleports to a random station, with more of them up next. On the globe, the camera goes too. */
export function useSurprise() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback(async () => {
    const drawn = await catalog.random({}, null, DRAWN).catch(() => []);
    const stations = withoutBroken(drawn, useBroken.getState().ids);
    const [station] = stations;
    if (!station) return showToast(t('catalog.errorHint'), [], { kind: 'error' });
    usePlayer.getState().play(station, stations);
    // Nobody chose this station: if it is silent, the next one will do.
    usePlayer.setState({ detours: DETOURS });
    if (pathname === '/') flyTo(station, { whirl: true });
    else if (!usePlayer.getState().expanded)
      void navigate({ to: '/', search: {} }).then(() => flyTo(station, { whirl: true }));
  }, [navigate, pathname, t]);
}
