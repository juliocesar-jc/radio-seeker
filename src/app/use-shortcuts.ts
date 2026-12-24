import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { enterRoom, leaveRoom, useRoom } from '@/focus/store';
import { presetStations } from '@/library/presets';
import { useLibrary } from '@/library/store';
import { usePlayer } from '@/player/store';
import { focusSearch } from '@/search/focus';
import { enterStandby, leaveStandby, useStandby } from '@/standby/store';
import { useSurprise } from '@/station/use-surprise';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

const onlyPlayer = () =>
  usePlayer.getState().expanded && document.querySelectorAll('[role=dialog]').length === 1;

export function useShortcuts() {
  const navigate = useNavigate();
  const surprise = useSurprise();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isTyping(event.target)
      )
        return;
      const player = usePlayer.getState();
      const onControl =
        event.target instanceof HTMLElement && event.target.closest('button,a,[role=slider]');
      // In the player the arrows are for the dial, wherever the focus is.
      const arrowsTaken =
        event.target instanceof HTMLElement &&
        (event.target.closest('[role=slider],[role=menu]') !== null ||
          (onControl && !event.target.closest('[data-player]')));
      // Covered pages stay still: only the player answers while a dialog is open.
      const covered = document.querySelector('[role=dialog]') !== null;
      if (covered && (event.key === '/' || event.key === 's')) return;
      if (/^[1-9]$/.test(event.key)) {
        const { presets, favorites } = useLibrary.getState();
        const id = presets[Number(event.key) - 1];
        const stations = presetStations(presets, favorites);
        const preset = stations.find((s) => s.id === id);
        if (preset) player.play(preset, stations);
        return;
      }
      switch (event.key) {
        case ' ':
          // Space on a focused button must press that button.
          if (onControl || !player.station) return;
          player.toggle();
          break;
        case 'ArrowLeft':
        case 'ArrowRight':
          if (arrowsTaken || !player.station) return;
          player.skip(event.key === 'ArrowRight' ? 1 : -1);
          break;
        case '/':
          void navigate({ to: '/search' });
          focusSearch();
          break;
        case 'z':
          if (useRoom.getState().open) leaveRoom();
          // Never behind a dialog. The player is one too, but the room is part of it.
          else if (!covered || onlyPlayer()) enterRoom();
          break;
        case 'b':
          if (useStandby.getState().open) leaveStandby();
          else if (!covered || onlyPlayer()) enterStandby();
          break;
        case 'm':
          player.toggleMute();
          break;
        case 'f':
          if (player.station) useLibrary.getState().toggleFavorite(player.station);
          break;
        case 's':
          void surprise();
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, surprise]);
}
