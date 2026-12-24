import { PictureInPicture } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { useI18n } from '@/i18n';
import { useTheme } from '@/settings/theme';
import { ArtSwitch } from '@/station/art-switch';
import { StationOrigin } from '@/station/station-bits';
import { IconButton } from '@/ui/button';
import type { Track } from './now-playing';
import { usePlayer } from './store';
import { Transport } from './transport';

interface PictureInPictureApi {
  requestWindow: (options: { width: number; height: number }) => Promise<Window>;
}

const api = (globalThis as { documentPictureInPicture?: PictureInPictureApi })
  .documentPictureInPicture;

const useMini = create<{ window: Window | null }>(() => ({ window: null }));

/** Only where the browser can keep a page's own window on top of the others. */
export function MiniWindowButton() {
  const { t } = useI18n();
  const mini = useMini((s) => s.window);
  if (!api) return null;
  return (
    <IconButton
      label={t(mini ? 'mini.close' : 'mini.open')}
      aria-pressed={mini !== null}
      className="aria-pressed:text-tuned!"
      onClick={() => {
        if (mini) return mini.close();
        void api.requestWindow({ width: 340, height: 132 }).then(
          (opened) => {
            for (const sheet of document.querySelectorAll('link[rel=stylesheet], style')) {
              opened.document.head.append(sheet.cloneNode(true));
            }
            opened.addEventListener('pagehide', () => useMini.setState({ window: null }));
            useMini.setState({ window: opened });
          },
          () => {},
        );
      }}
    >
      <PictureInPicture />
    </IconButton>
  );
}

export function MiniWindow({ track }: { track: Track | null }) {
  const mini = useMini((s) => s.window);
  const theme = useTheme();
  const station = usePlayer((s) => s.station);
  const [ready, setReady] = useState<Window | null>(null);

  useEffect(() => {
    if (!mini) return;
    mini.document.documentElement.dataset.theme = theme;
    mini.document.title = 'Radio Seeker';
    setReady(mini);
  }, [mini, theme]);

  if (!mini || ready !== mini || !station) return null;
  return createPortal(
    <div data-console className="flex h-dvh items-center gap-4 bg-bg p-4 text-text">
      <ArtSwitch station={station} className="size-24 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{station.name}</p>
        {track ? (
          <p className="truncate text-[13px] text-muted">
            {[track.artist, track.title].filter(Boolean).join(' · ')}
          </p>
        ) : (
          <StationOrigin station={station} className="text-[13px] text-muted" />
        )}
        <div className="mt-2 -ml-2">
          <Transport />
        </div>
      </div>
    </div>,
    mini.document.body,
  );
}
