import { catalog } from '@/catalog/client';
import type { Station } from '@/catalog/format';
import { isActive, usePlayer } from '@/player/store';

const BEHIND = 15;
const AHEAD = 45;

/** Starts right away and fills previous/next with the neighbours once they are known. */
export async function playFromRows(rows: Int32Array, at: number, station: Station) {
  const { station: current, status, toggle } = usePlayer.getState();
  if (current?.id === station.id && isActive(status)) return toggle(station);
  // Also when resuming: after a reload the last station is back, but not the list around it.
  toggle(station, [station]);
  const from = Math.max(0, at - BEHIND);
  const queue = await catalog.hydrate([...rows.slice(from, at + AHEAD)]);
  // The listener may have moved on in the meantime.
  if (usePlayer.getState().station?.id === station.id) usePlayer.setState({ queue });
}
