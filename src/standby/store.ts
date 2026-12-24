import { create } from 'zustand';
import { usePlayer } from '@/player/store';

export const useStandby = create<{ open: boolean }>(() => ({ open: false }));

/** Must come from a click or key: browsers only go full screen then, and some never do. */
export function enterStandby() {
  if (!usePlayer.getState().station) return;
  useStandby.setState({ open: true });
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
}

export function leaveStandby() {
  if (!useStandby.getState().open) return;
  useStandby.setState({ open: false });
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
