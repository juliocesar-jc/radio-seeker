import { Plus } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { isActive, usePlayer } from '@/player/store';
import { Button } from '@/ui/button';
import { StationArt } from '@/ui/station-art';
import { tip } from '@/ui/tooltip';
import { presetStations } from './presets';
import { useLibrary } from './store';

const SLOT = 'preset relative flex flex-col justify-between rounded-2xl p-3 text-left';

/**
 * Nine memories, like in a car. Keys 1 to 9 play them from anywhere. To rearrange, pick one and then
 * its new place, which works the same with a finger, a mouse or a keyboard.
 */
export function PresetRow() {
  const { t } = useI18n();
  const presets = useLibrary((s) => s.presets);
  const favorites = useLibrary((s) => s.favorites);
  const movePreset = useLibrary((s) => s.movePreset);
  const station = usePlayer((s) => s.station);
  const active = usePlayer((s) => isActive(s.status));
  const toggle = usePlayer((s) => s.toggle);
  const [arranging, setArranging] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const saved = presets.map((id) => favorites.find((s) => s.id === id) ?? null);
  // Phones get full rows up to the first free place, instead of a wall of empty ones.
  const last = saved.findLastIndex((s) => s !== null);
  const rows = arranging ? 9 : Math.min(9, Math.ceil((last + 2) / 3) * 3);

  const arrange = (slot: number) => {
    if (picked === null) return setPicked(slot);
    if (picked !== slot) movePreset(picked, slot);
    setPicked(null);
  };

  return (
    <section aria-label={t('library.presets')} className="mt-8">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 className="wide text-lg max-sm:flex-1">{t('library.presets')}</h2>
        <p
          className="min-w-0 flex-1 text-sm max-sm:order-last max-sm:basis-full text-pretty text-muted"
          aria-live="polite"
        >
          {arranging ? (
            t('library.arrangeHint')
          ) : (
            <span className="pointer-coarse:hidden">{t('library.presetsHint')}</span>
          )}
        </p>
        {favorites.length > 1 && (
          <Button
            aria-pressed={arranging}
            onClick={() => {
              setArranging(!arranging);
              setPicked(null);
            }}
          >
            {t(arranging ? 'library.arrangeDone' : 'library.arrange')}
          </Button>
        )}
      </div>
      <div data-console className="glass grid grid-cols-3 gap-1.5 rounded-3xl p-2 sm:grid-cols-9">
        {saved.map((preset, i) => {
          const hidden = i >= rows && 'max-sm:hidden';
          const number = <span className="narrow text-2xl leading-none">{i + 1}</span>;
          if (!preset && !arranging) {
            return (
              <Link
                // biome-ignore lint/suspicious/noArrayIndexKey: the button is its number.
                key={i}
                to="/search"
                aria-label={`${i + 1}: ${t('library.presetAdd')}`}
                {...tip(t('library.presetAdd'))}
                className={clsx(SLOT, 'preset-free text-faint hover:text-text', hidden)}
              >
                {number}
                <Plus weight="bold" />
              </Link>
            );
          }
          const on = !arranging && preset !== null && preset.id === station?.id && active;
          return (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: the button is its number.
              key={i}
              type="button"
              aria-pressed={arranging ? picked === i : on}
              aria-label={`${i + 1}: ${preset?.name ?? t('library.presetAdd')}`}
              {...tip(preset?.name, { shortcut: String(i + 1) })}
              onClick={() => {
                if (arranging) arrange(i);
                else if (preset) toggle(preset, presetStations(presets, favorites));
              }}
              className={clsx(
                SLOT,
                (on || picked === i) && 'preset-in',
                arranging && picked !== i && 'outline-1 outline-line-strong outline-dashed',
                hidden,
              )}
            >
              <span className="flex w-full items-start justify-between">
                <span className="flex items-center gap-2">
                  {number}
                  <span className="preset-led" data-on={on || undefined} />
                </span>
                {preset && <StationArt station={preset} className="size-9 rounded-xl" />}
              </span>
              <span className="w-full truncate text-[13px] font-semibold">{preset?.name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
