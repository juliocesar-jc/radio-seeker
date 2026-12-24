import { create } from 'zustand';
import { usePlayer } from '@/player/store';

export const useRoom = create<{ open: boolean }>(() => ({ open: false }));

/** Must come from a click or key: browsers only go full screen then, and some never do. */
export function enterRoom() {
  if (!usePlayer.getState().station) return;
  useRoom.setState({ open: true });
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
}

export function leaveRoom() {
  useRoom.setState({ open: false });
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
