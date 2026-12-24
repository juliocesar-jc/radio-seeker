import { SkipBack, SkipForward, SpeakerHigh, SpeakerLow, SpeakerX } from '@phosphor-icons/react';
import clsx from 'clsx';
import { Slider } from 'radix-ui';
import { useI18n } from '@/i18n';
import { PlayGlyph } from '@/station/station-bits';
import { IconButton } from '@/ui/button';
import { tip } from '@/ui/tooltip';
import { isActive, usePlayer } from './store';

export function PlayButton({ large = false }: { large?: boolean }) {
  const { t } = useI18n();
  const toggle = usePlayer((s) => s.toggle);
  const active = usePlayer((s) => isActive(s.status));
  return (
    <button
      type="button"
      onClick={() => toggle()}
      aria-label={t(active ? 'player.pause' : 'player.play')}
      {...tip(t(active ? 'player.pause' : 'player.play'), { shortcut: t('key.space') })}
      className={clsx(
        'grid shrink-0 place-items-center rounded-full bg-text text-bg transition-transform hover:scale-105 active:scale-96',
        large ? 'size-19 text-3xl' : 'size-12 text-xl flat:size-11',
      )}
    >
      <PlayGlyph playing={active} />
    </button>
  );
}

export function Transport({ large = false }: { large?: boolean }) {
  const { t } = useI18n();
  const skip = usePlayer((s) => s.skip);
  const single = usePlayer((s) => s.queue.length < 2);
  return (
    <div className="flex items-center gap-1 px-2">
      <IconButton
        size={large ? 'lg' : 'md'}
        label={t('player.previous')}
        shortcut="←"
        disabled={single}
        onClick={() => skip(-1)}
      >
        <SkipBack weight="fill" />
      </IconButton>
      <PlayButton large={large} />
      <IconButton
        size={large ? 'lg' : 'md'}
        label={t('player.next')}
        shortcut="→"
        disabled={single}
        onClick={() => skip(1)}
      >
        <SkipForward weight="fill" />
      </IconButton>
    </div>
  );
}

export function Volume({ className }: { className?: string }) {
  const { t } = useI18n();
  const { volume, muted, setVolume, toggleMute } = usePlayer();
  const silent = muted || volume === 0;
  const VolumeIcon = silent ? SpeakerX : volume < 0.5 ? SpeakerLow : SpeakerHigh;
  return (
    <div className={clsx('flex items-center', className)}>
      <IconButton
        label={t(silent ? 'player.unmute' : 'player.mute')}
        shortcut="M"
        onClick={toggleMute}
      >
        <VolumeIcon />
      </IconButton>
      <Slider.Root
        value={[muted ? 0 : volume]}
        max={1}
        step={0.01}
        onValueChange={([value = 0]) => setVolume(value)}
        className="group relative flex h-11 w-24 flex-1 touch-none items-center"
      >
        <Slider.Track className="relative h-1 grow overflow-hidden rounded-full bg-line-strong transition-[height] group-hover:h-1.5">
          <Slider.Range className="absolute h-full bg-text group-hover:bg-glow" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={t('player.volume')}
          className="block size-3.5 rounded-full bg-text transition-transform group-hover:scale-115"
        />
      </Slider.Root>
    </div>
  );
}
