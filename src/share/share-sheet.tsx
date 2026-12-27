import { DownloadSimple, LinkSimple, ShareNetwork, X } from '@phosphor-icons/react';
import clsx from 'clsx';
import { motion } from 'motion/react';
import qrcode from 'qrcode-generator';
import { Dialog } from 'radix-ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Station } from '@/catalog/format';
import { useI18n } from '@/i18n';
import { SPRINGS } from '@/lib/motion';
import { stationPath } from '@/lib/share-link';
import { hourAt } from '@/lib/sky';
import { useBackToClose } from '@/lib/use-back-to-close';
import { audio, usePlayer } from '@/player/store';
import { Button, IconButton } from '@/ui/button';
import { Segmented } from '@/ui/segmented';
import { GeneratedArt } from '@/ui/station-art';
import { Tilt } from '@/ui/tilt';
import { showToast } from '@/ui/toast';
import {
  drawPoster,
  FORMATS,
  type Format,
  loadPosterFonts,
  type PosterData,
  posterArt,
} from './poster';
import { closeShare, useSharing } from './store';

function qrOf(url: string): boolean[][] {
  const code = qrcode(0, 'M');
  code.addData(url);
  code.make();
  const n = code.getModuleCount();
  return Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => code.isDark(r, c)),
  );
}

/** The sound of this moment, if this is the station playing and it lets browsers read it. */
function soundOf(station: Station): number[] | null {
  const { station: playing, status } = usePlayer.getState();
  if (playing?.id !== station.id || status !== 'playing') return null;
  const data = new Uint8Array(1024);
  if (!audio().spectrum(data)) return null;
  return Array.from({ length: 28 }, (_, i) => {
    const bin = Math.floor(2 * 240 ** (i / 27));
    return Math.min(1, ((data[bin] ?? 0) / 255) ** 2.4 * (0.72 + (i / 28) * 0.9));
  });
}

export default function ShareSheet() {
  const station = useSharing((s) => s.station);
  useBackToClose(station !== null, closeShare);
  return (
    <Dialog.Root open={station !== null} onOpenChange={(open) => !open && closeShare()}>
      {station && <Sheet key={station.id} station={station} />}
    </Dialog.Root>
  );
}

function Sheet({ station }: { station: Station }) {
  const i18n = useI18n();
  const { t } = i18n;
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<HTMLDivElement>(null);
  const [format, setFormat] = useState<Format>('story');
  const [data, setData] = useState<PosterData | null>(null);
  const url = new URL(stationPath(station.id), location.origin).href;
  const place = station.place;
  const [opened] = useState(() => new Date());

  const sentence = useMemo(
    () =>
      place
        ? t('share.sentence', {
            time: i18n.time(opened, place.tz),
            place: i18n.place(place),
            name: station.name,
          })
        : t('share.sentencePlain', { name: station.name }),
    [i18n, t, opened, place, station.name],
  );

  useEffect(() => {
    let current = true;
    const sound = soundOf(station);
    void Promise.all([
      posterArt(station, drawing.current?.querySelector('svg') ?? null),
      loadPosterFonts(),
    ]).then(([art]) => {
      if (!current) return;
      setData({
        station,
        art,
        sound,
        hour: place ? hourAt(opened, place.tz) : 22,
        time: place ? i18n.time(opened, place.tz) : '',
        place: place
          ? [i18n.place(place), place.name && i18n.country(place.country)]
              .filter(Boolean)
              .join(', ')
          : '',
        qr: qrOf(url),
        host: location.host,
      });
    });
    return () => {
      current = false;
    };
  }, [station, place, opened, i18n, url]);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !data) return;
    Object.assign(ctx.canvas, FORMATS[format]);
    drawPoster(ctx, format, data);
  }, [data, format]);

  const picture = async (): Promise<File | null> => {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.current?.toBlob(resolve, 'image/png');
    });
    const name = station.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    return blob && new File([blob], `radio-seeker-${name || 'radio'}.png`, { type: 'image/png' });
  };

  const save = async () => {
    const file = await picture();
    if (!file) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };

  const share = async () => {
    const file = await picture();
    const text = `${sentence} ${url}`;
    try {
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
      } else await navigator.share({ title: station.name, text: sentence, url });
      closeShare();
    } catch {
      // Dismissing the system's own sheet is not an error.
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      showToast(t('player.linkCopied'), [], { kind: 'done' });
      closeShare();
    } catch {
      showToast(url);
    }
  };

  const canShare = typeof navigator.share === 'function';
  const { width, height } = FORMATS[format];

  return (
    <Dialog.Portal>
      <Dialog.Overlay className="veil fixed inset-0 z-70" />
      <Dialog.Content
        aria-describedby={undefined}
        className="fixed inset-0 z-70 grid place-items-center overflow-y-auto p-3 outline-none"
        onPointerDown={(event) => event.target === event.currentTarget && closeShare()}
      >
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRINGS.sheet}
          className="relative grid w-full max-w-3xl items-center gap-6 rounded-4xl border border-line bg-surface p-5 sm:grid-cols-[minmax(0,1fr)_17rem] sm:gap-8 sm:p-7"
        >
          <Dialog.Close asChild>
            <IconButton label={t('common.close')} className="absolute top-3 right-3 z-10">
              <X weight="bold" />
            </IconButton>
          </Dialog.Close>
          <div className="flex h-[clamp(11rem,min(44dvh,100dvh-24rem),30rem)] items-center justify-center sm:h-[min(70dvh,34rem)]">
            {!data && (
              <div
                className={clsx(
                  'max-h-full max-w-full animate-pulse rounded-2xl bg-raised',
                  format === 'story' ? 'h-full' : 'w-full',
                )}
                style={{ aspectRatio: `${width} / ${height}` }}
              />
            )}
            {data && (
              <Tilt
                key={format}
                corner={16}
                degrees={7}
                className={clsx(
                  'poster-in max-h-full max-w-full',
                  format === 'story' ? 'h-full' : 'w-full',
                )}
                style={{ aspectRatio: `${width} / ${height}` }}
              >
                <canvas
                  ref={canvas}
                  role="img"
                  aria-label={sentence}
                  className="size-full rounded-2xl"
                />
              </Tilt>
            )}
          </div>
          <div className="space-y-5">
            <div>
              <Dialog.Title className="wide pr-10 text-2xl leading-tight text-balance">
                {t('share.title')}
              </Dialog.Title>
              <p className="mt-2 text-[15px] text-pretty text-muted">{sentence}</p>
            </div>
            <Segmented
              label={t('share.format')}
              value={format}
              onChange={setFormat}
              options={[
                { value: 'story', label: t('share.story') },
                { value: 'wide', label: t('share.wide') },
              ]}
            />
            <div className="grid gap-2">
              {canShare && (
                <Button kind="solid" className="h-13" disabled={!data} onClick={() => void share()}>
                  <ShareNetwork weight="bold" /> {t('player.share')}
                </Button>
              )}
              <Button
                kind={canShare ? 'soft' : 'solid'}
                disabled={!data}
                onClick={() => void save()}
              >
                <DownloadSimple weight="bold" /> {t('share.save')}
              </Button>
              <Button onClick={() => void copy()}>
                <LinkSimple weight="bold" /> {t('share.copy')}
              </Button>
            </div>
          </div>
        </motion.div>
        {/* Copied into the poster when the logo cannot be. */}
        <div ref={drawing} hidden>
          <GeneratedArt station={station} plain />
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
