import clsx from 'clsx';
import type { Station } from '@/catalog/format';
import { genresOf } from '@/catalog/genres';
import { throwArt } from '@/dock/throw-art';
import { useI18n } from '@/i18n';
import { useIsBroken } from '@/library/broken';
import { Equalizer } from '@/ui/equalizer';
import { StationArt } from '@/ui/station-art';
import { tip } from '@/ui/tooltip';
import { FavoriteButton, PlayGlyph, StationOrigin, usePlayLabel } from './station-bits';
import { useLanding } from './station-card';
import { StationLink } from './station-link';

export function StationRow({
  station,
  onPlay,
  hideOrigin = false,
}: {
  station: Station;
  onPlay: () => void;
  hideOrigin?: boolean;
}) {
  const { t, language } = useI18n();
  const { active, status, label } = usePlayLabel(station);
  const landing = useLanding(station.id);
  const genres = genresOf(station.genres).slice(0, 2);
  const broken = useIsBroken(station.id);
  // Without a genre, the language is the next best clue of what it sounds like.
  const about = genres.length
    ? genres.map((g) => t(`genre.${g}`))
    : station.languages.slice(0, 2).map(language);
  return (
    <article
      className={clsx(
        'group relative flex h-[76px] items-center gap-3 rounded-2xl px-2 transition-colors hover:bg-line',
        active && 'bg-line',
        broken && 'opacity-60',
      )}
    >
      <button
        type="button"
        onClick={(event) => {
          if (!active) throwArt(event.currentTarget);
          onPlay();
        }}
        aria-label={label}
        className="relative size-15 shrink-0 overflow-hidden rounded-2xl active:scale-96 after:absolute after:-inset-2"
      >
        <StationArt
          station={station}
          className={clsx('size-full', landing && '[view-transition-name:station-art]')}
        />
        <span
          className={clsx(
            'absolute inset-0 grid place-items-center bg-black/50 text-white transition-opacity',
            active
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
          )}
        >
          {active ? (
            <Equalizer moving={status === 'playing'} className="text-[#ffb65c]" />
          ) : (
            <PlayGlyph playing={false} className="text-xl" />
          )}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <StationLink
          station={station}
          className={clsx(
            'block truncate text-[15px] font-semibold hover:underline',
            active && 'text-tuned',
          )}
        >
          {station.name}
        </StationLink>
        {broken ? (
          <p className="truncate text-[13px] text-needle">{t('station.brokenMark')}</p>
        ) : (
          !hideOrigin && <StationOrigin station={station} className="text-[13px] text-muted" />
        )}
        <p className="flex gap-1.5 truncate text-[13px] text-muted">
          {about.length > 0 && <span className="truncate">{about.join(', ')}</span>}
          {about.length > 0 && station.bitrate > 0 && <span aria-hidden="true">·</span>}
          {station.bitrate > 0 && <span className="shrink-0">{station.bitrate} kbps</span>}
          {!station.secure && (
            <span
              {...tip(t('station.outside'))}
              className="shrink-0 rounded-sm border border-line-strong px-1 text-xs/4"
            >
              HTTP
            </span>
          )}
        </p>
      </div>
      <FavoriteButton
        station={station}
        size="sm"
        className="opacity-60 group-hover:opacity-100 aria-pressed:opacity-100"
      />
    </article>
  );
}

export function StationRowSkeleton() {
  return (
    <div className="flex h-[76px] items-center gap-3 px-2" aria-hidden="true">
      <div className="size-15 shrink-0 rounded-2xl bg-raised" />
      <div className="flex-1">
        <div className="h-3.5 w-1/2 rounded-full bg-raised" />
        <div className="mt-2 h-3 w-1/3 rounded-full bg-raised" />
      </div>
    </div>
  );
}
