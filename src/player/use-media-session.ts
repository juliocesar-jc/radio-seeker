import { useEffect } from 'react';
import { useI18n } from '@/i18n';
import type { Track } from './now-playing';
import { isActive, usePlayer } from './store';

/** Lock screen, headphones and keyboard media keys. */
export function useMediaSession(track: Track | null) {
  const station = usePlayer((s) => s.station);
  const status = usePlayer((s) => s.status);
  const i18n = useI18n();

  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session || !station) return;
    const place = [station.place?.name && i18n.place(station.place), i18n.country(station.country)]
      .filter(Boolean)
      .join(', ');
    session.metadata = new MediaMetadata({
      title: track?.title || station.name,
      artist: track ? track.artist || station.name : place,
      album: track ? station.name : '',
      artwork: [track?.cover, station.logo]
        .filter((src) => !!src)
        .map((src) => ({ src: src as string })),
    });
    document.title = track?.title
      ? `${track.title} · ${station.name}`
      : isActive(status)
        ? station.name
        : 'Radio Seeker';
  }, [station, track, status, i18n]);

  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session) return;
    session.playbackState = isActive(status) ? 'playing' : status === 'paused' ? 'paused' : 'none';
  }, [status]);

  useEffect(() => {
    const session = navigator.mediaSession;
    if (!session) return;
    const { toggle, pause, skip } = usePlayer.getState();
    const handlers: [MediaSessionAction, () => void][] = [
      ['play', () => toggle()],
      ['pause', pause],
      ['stop', pause],
      ['previoustrack', () => skip(-1)],
      ['nexttrack', () => skip(1)],
    ];
    for (const [action, handler] of handlers) session.setActionHandler(action, handler);
    return () => {
      for (const [action] of handlers) session.setActionHandler(action, null);
    };
  }, []);
}
