import { CassetteTape, FolderPlus, Play } from '@phosphor-icons/react';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { type CSSProperties, useMemo } from 'react';
import { usePage } from '@/app/use-page';
import { catalog } from '@/catalog/client';
import { useQuery } from '@/catalog/use-catalog';
import { useI18n } from '@/i18n';
import { isActive, usePlayer } from '@/player/store';
import { StationCard } from '@/station/station-card';
import { Button, buttonStyles } from '@/ui/button';
import { CatalogError } from '@/ui/catalog-error';
import { Empty } from '@/ui/empty';
import { showToast } from '@/ui/toast';
import { Cassette, tapeHue } from './cassette';
import { useLibrary } from './store';
import { readTapeLink, useTapes } from './tapes';

/** A tape somebody sent. It is all in the address, so there is nothing to look up but the stations. */
export function TapePage() {
  const i18n = useI18n();
  const { t } = i18n;
  const hash = useLocation({ select: (l) => l.hash });
  const tape = useMemo(() => readTapeLink(hash), [hash]);
  const navigate = useNavigate();
  const { play, toggle } = usePlayer();
  const playing = usePlayer((s) => (isActive(s.status) ? s.station?.id : undefined));
  const { data, error } = useQuery(`tape:${hash}`, async () => {
    const found = await Promise.all((tape?.stations ?? []).map((id) => catalog.find(id)));
    return found.filter((s) => s !== null);
  });
  usePage({ title: tape?.name ?? t('tape.title'), path: '/tape', hidden: true });

  if (!tape) {
    return (
      <Empty icon={<CassetteTape />} title={t('tape.badLink')} hint={t('tape.badLinkHint')}>
        <Link to="/discover" className={buttonStyles('solid')}>
          {t('library.explore')}
        </Link>
      </Empty>
    );
  }
  if (error) return <CatalogError />;
  const stations = data ?? [];

  const keep = () => {
    const { favorites, toggleFavorite } = useLibrary.getState();
    const known = new Set(favorites.map((s) => s.id));
    // From the last to the first, since each new favourite goes to the top.
    for (const station of stations.toReversed())
      if (!known.has(station.id)) toggleFavorite(station);
    useTapes.getState().save({ name: tape.name, stations: stations.map((s) => s.id) });
    showToast(t('tape.kept', { name: tape.name }), [], { kind: 'done', about: 'library' });
    void navigate({ to: '/library' });
  };

  return (
    <div className="pb-dock">
      <header
        className="station-field -mt-24 pt-28 pb-10"
        style={{ '--hue': tapeHue(tape.name) } as CSSProperties}
      >
        <div className="mx-auto flex max-w-[1400px] flex-col gap-7 px-5 sm:flex-row sm:items-end sm:gap-12 sm:px-8">
          <Cassette
            name={tape.name}
            count={stations.length}
            playing={stations.some((s) => s.id === playing)}
            className="rise max-w-80 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-muted">{t('tape.sent')}</p>
            <h1 className="wide mt-1 text-[clamp(2.2rem,6vw,4.4rem)] leading-none text-balance [overflow-wrap:anywhere]">
              {tape.name}
            </h1>
            <p className="mt-3 text-muted">{i18n.count('stations', tape.stations.length)}</p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Button
                kind="solid"
                className="h-13 px-7 text-base"
                disabled={!stations[0]}
                onClick={() => stations[0] && play(stations[0], stations)}
              >
                <Play weight="fill" /> {t('tape.play')}
              </Button>
              <Button className="h-13" disabled={!stations[0]} onClick={keep}>
                <FolderPlus className="text-xl" /> {t('tape.keepAll')}
              </Button>
            </div>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1400px] px-5 pt-10 sm:px-8">
        {data && stations.length < tape.stations.length && (
          <p className="mb-6 text-sm text-muted">
            {t('tape.missing', { n: tape.stations.length - stations.length })}
          </p>
        )}
        <div className="station-grid">
          {stations.map((station) => (
            <StationCard
              key={station.id}
              station={station}
              className="w-full! sm:w-full!"
              onPlay={() => toggle(station, stations)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
