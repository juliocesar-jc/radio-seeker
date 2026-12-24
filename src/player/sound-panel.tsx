import { DownloadSimple, X } from '@phosphor-icons/react';
import { Dialog } from 'radix-ui';
import { type CSSProperties, useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { useBackToClose } from '@/lib/use-back-to-close';
import { SwitchRow } from '@/settings/switch-row';
import { Button, Chip, IconButton } from '@/ui/button';
import { Knob } from './knob';
import { canRecord, MAX_SECONDS, stopRecording, useRecorder } from './recorder';
import { BANDS, PRESETS, type Preset, useSound } from './sound';
import { audio, usePlayer } from './store';

export default function SoundPanel({ onClose }: { onClose: () => void }) {
  const i18n = useI18n();
  const { t } = i18n;
  useBackToClose(true, onClose);
  const sound = useSound();
  const readable = usePlayer((s) => s.readable && s.status === 'playing');
  const signed = new Intl.NumberFormat('en', { signDisplay: 'exceptZero' });

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="veil fixed inset-0 z-70" />
        <Dialog.Content
          aria-describedby={undefined}
          className="rise fixed inset-x-3 top-1/2 z-70 mx-auto max-h-[94dvh] max-w-sm -translate-y-1/2 overflow-y-auto rounded-3xl border border-line bg-surface p-6 outline-none"
        >
          <Dialog.Close asChild>
            <IconButton label={t('common.close')} className="absolute top-3 right-3">
              <X weight="bold" />
            </IconButton>
          </Dialog.Close>
          <Dialog.Title className="wide pr-10 text-xl leading-tight">
            {t('sound.title')}
          </Dialog.Title>
          {!readable && (
            <p className="mt-3 rounded-2xl bg-line px-4 py-3 text-[15px] text-pretty">
              {t('sound.unreadable')}
            </p>
          )}
          <div className="knob-front mt-5 flex justify-around">
            {BANDS.map((band) => (
              <Knob
                key={band}
                label={t(`sound.${band}`)}
                value={sound[band]}
                text={`${signed.format(sound[band])} dB`}
                disabled={!readable}
                onChange={(value) => sound.tune({ [band]: value })}
              />
            ))}
          </div>
          <fieldset
            className="mt-5 flex flex-wrap justify-center gap-2 max-sm:gap-1.5"
            disabled={!readable}
          >
            <legend className="sr-only">{t('sound.presets')}</legend>
            {(Object.keys(PRESETS) as Preset[]).map((preset) => (
              <Chip
                key={preset}
                active={BANDS.every((band) => PRESETS[preset][band] === sound[band])}
                className={readable ? undefined : 'opacity-40'}
                onClick={() => sound.tune(PRESETS[preset])}
              >
                {t(`sound.${preset}`)}
              </Chip>
            ))}
          </fieldset>
          <div className="mt-6">
            <SwitchRow label={t('sound.even')} checked={sound.even} onChange={sound.setEven} />
          </div>
          {canRecord() && <Record enabled={readable} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Half a minute of what is on, to remember a song by. */
function Record({ enabled }: { enabled: boolean }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { since, clip } = useRecorder();
  const station = usePlayer((s) => s.station);
  const [url, setUrl] = useState<string>();
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!since) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [since]);
  useEffect(() => {
    if (!clip) return setUrl(undefined);
    const made = URL.createObjectURL(clip.file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [clip]);
  const seconds = since ? Math.max(0, Math.floor((now - since) / 1000)) : 0;

  return (
    <section className="mt-6 border-t border-line pt-5">
      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={!enabled && !since}
          aria-label={t(since ? 'sound.stop' : 'sound.record')}
          aria-pressed={since !== null}
          className="record-button"
          style={{ '--done': seconds / MAX_SECONDS } as CSSProperties}
          onClick={() => {
            if (since) stopRecording();
            else if (station) audio().record(station.name);
          }}
        >
          <i className="record-dot" />
        </button>
        <div className="min-w-0">
          <p className="font-semibold">
            {since ? t('sound.recording', { n: MAX_SECONDS - seconds }) : t('sound.record')}
          </p>
          <p className="mt-0.5 text-[13px] text-pretty text-muted">{t('sound.recordHint')}</p>
        </div>
      </div>
      {clip && url && (
        <div className="mt-4 flex items-center gap-2">
          {/* biome-ignore lint/a11y/useMediaCaption: a snippet of live radio has no captions. */}
          <audio controls src={url} className="h-11 min-w-0 flex-1" />
          <Button
            className="px-4"
            onClick={() => {
              const link = document.createElement('a');
              link.href = url;
              link.download = clip.file.name;
              link.click();
            }}
          >
            <DownloadSimple className="text-xl" /> {t('tape.save')}
          </Button>
        </div>
      )}
    </section>
  );
}
