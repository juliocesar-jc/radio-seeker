import { useLocation, useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { catalog } from '@/catalog/client';
import { flyTo } from '@/globe/focus';
import { usePlayer } from '@/player/store';

/** Teleports to a random station. On the globe, the camera travels there too. */
export function useSurprise() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback(async () => {
    const station = await catalog.random({}, null);
    if (!station) return;
    usePlayer.getState().play(station, [station]);
    if (pathname === '/') flyTo(station, true);
    else if (!usePlayer.getState().expanded)
      void navigate({ to: '/', search: {} }).then(() => flyTo(station, true));
  }, [navigate, pathname]);
}
