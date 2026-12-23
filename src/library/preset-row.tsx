import clsx from 'clsx';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { isActive, usePlayer } from '@/player/store';
import { StationArt } from '@/ui/station-art';
import { useLibrary } from './store';

/** Nine memories, like in a car. Keys 1 to 9 play them from anywhere; dragging swaps two. */
export function PresetRow() {
  const { t } = useI18n();
  const presets = useLibrary((s) => s.presets);
  const favorites = useLibrary((s) => s.favorites);
  const movePreset = useLibrary((s) => s.movePreset);
  const station = usePlayer((s) => s.station);
  const active = usePlayer((s) => isActive(s.status));
  const toggle = usePlayer((s) => s.toggle);
  const [dragging, setDragging] = useState<number | null>(null);
  const saved = presets.map((id) => favorites.find((s) => s.id === id) ?? null);

  return (
    <section aria-label={t('library.presets')} className="mt-8">
      <div
        data-console
        className="glass grid grid-cols-3 gap-1.5 rounded-[26px] p-1.5 sm:grid-cols-9"
      >
        {saved.map((preset, i) => {
          const on = preset !== null && preset.id === station?.id && active;
          return (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: the button is its number.
              key={i}
              type="button"
              disabled={!preset}
              aria-pressed={on}
              aria-label={
                preset ? `${i + 1}: ${preset.name}` : `${i + 1}: ${t('library.presetFree')}`
              }
              title={preset?.name}
              draggable={preset !== null}
              onDragStart={() => setDragging(i)}
              onDragEnd={() => setDragging(null)}
              onDragOver={(event) => dragging !== null && event.preventDefault()}
              onDrop={() => dragging !== null && movePreset(dragging, i)}
              onClick={() =>
                preset &&
                toggle(
                  preset,
                  saved.filter((s) => s !== null),
                )
              }
              className={clsx(
                'preset relative flex h-24 flex-col justify-between overflow-hidden rounded-[20px] p-3 text-left',
                on
                  ? 'bg-glow text-on-glow'
                  : 'bg-line hover:bg-line-strong disabled:bg-transparent',
                dragging === i && 'opacity-50',
              )}
            >
              <span className="flex w-full items-start justify-between">
                <span className="narrow text-[28px] leading-none">{i + 1}</span>
                {preset && <StationArt station={preset} className="size-9 rounded-[11px]" />}
              </span>
              <span
                className={clsx(
                  'w-full truncate text-[13px] font-semibold',
                  !preset && 'font-normal text-faint',
                )}
              >
                {preset?.name ?? t('library.presetFree')}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted pointer-coarse:hidden">{t('library.presetsHint')}</p>
    </section>
  );
}
