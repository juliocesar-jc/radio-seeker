import { useLocation, useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { catalog } from '@/catalog/client';
import { flyTo } from '@/globe/focus';
import { usePlayer } from '@/player/store';

const DRAWN = 16;
const DETOURS = 3;

/** Teleports to a random station, with more of them up next. On the globe, the camera goes too. */
export function useSurprise() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback(async () => {
    const stations = await catalog.random({}, null, DRAWN);
    const [station] = stations;
    if (!station) return;
    usePlayer.getState().play(station, stations);
    // Nobody chose this station: if it is silent, the next one will do.
    usePlayer.setState({ detours: DETOURS });
    if (pathname === '/') flyTo(station, { whirl: true });
    else if (!usePlayer.getState().expanded)
      void navigate({ to: '/', search: {} }).then(() => flyTo(station, { whirl: true }));
  }, [navigate, pathname]);
}
