import type { Station } from '@/catalog/format';
import { usePlayer } from './store';

/**
 * A secure page may not play a stream without HTTPS, but a window of its own may show one: the
 * browser draws its player there. Small, so it stays beside the app.
 */
export function openOutside(station: Station) {
  usePlayer.getState().pause();
  window.open(station.stream, '_blank', 'popup,noopener,noreferrer,width=460,height=200');
}
