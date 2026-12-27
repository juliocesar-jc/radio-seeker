import { IdentificationCard, Shuffle, Trash } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { usePage } from '@/app/use-page';
import { useI18n } from '@/i18n';
import { usePlayer } from '@/player/store';
import { StationCard } from '@/station/station-card';
import { Button } from '@/ui/button';
import { Segmented } from '@/ui/segmented';
import { showToast } from '@/ui/toast';
import { tip } from '@/ui/tooltip';
import { BackupButtons } from './backup-buttons';
import { CitiesNow } from './cities-now';
import { useDiary } from './diary';
import { PresetRow } from './preset-row';
import { Songs } from './songs';
import { Starters } from './starters';
import { useLibrary } from './store';
import { TapeShelf } from './tape-shelf';
import { stationsOf, useTapes } from './tapes';

type Tab = 'favorites' | 'recents' | 'songs';

export function LibraryPage() {
  const i18n = useI18n();
  const { t } = i18n;
  usePage({ title: t('library.title'), path: '/library', hidden: true });
  const { favorites, recents, clearRecents } = useLibrary();
  const { toggle, play } = usePlayer();
  const songs = useDiary((s) => s.songs);
  const clearSongs = useDiary((s) => s.clear);
  const [tab, setTab] = useState<Tab>('favorites');
  const tapes = useTapes((s) => s.tapes);
  const [chosen, setChosen] = useState<string | null>(null);
  const tape = tapes.find((one) => one.id === chosen) ?? null;
  const stations = tab === 'recents' ? recents : tape ? stationsOf(tape, favorites) : favorites;

  const shuffle = () => {
    const queue = [...stations].sort(() => Math.random() - 0.5);
    if (queue[0]) play(queue[0], queue);
  };

  return (
    <div className="mx-auto max-w-[1400px] px-5 pt-8 pb-dock sm:px-8">
      <h1 className="wide text-[clamp(2.2rem,7vw,4.2rem)] leading-none">{t('library.title')}</h1>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <div className="min-w-0 max-w-sm flex-1 sm:basis-96">
          <Segmented
            label={t('library.title')}
            value={tab}
            onChange={setTab}
            options={[
              { value: 'favorites', label: t('library.favorites') },
              { value: 'recents', label: t('library.recents') },
              { value: 'songs', label: t('library.songs') },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:order-last max-sm:w-full max-sm:empty:hidden sm:grow sm:justify-end">
          {tab !== 'songs' && stations.length > 1 && (
            <Button kind="solid" onClick={shuffle}>
              <Shuffle weight="bold" /> {t('library.shuffle')}
            </Button>
          )}
          {tab === 'recents' && recents.length > 0 && (
            <Button
              onClick={() => {
                clearRecents();
                showToast(
                  t('library.recentsCleared'),
                  [{ label: t('common.undo'), onClick: () => useLibrary.setState({ recents }) }],
                  { kind: 'gone' },
                );
              }}
            >
              <Trash weight="bold" /> {t('library.clearRecents')}
            </Button>
          )}
          {tab === 'songs' && songs.some((s) => !s.kept) && (
            <Button
              onClick={() => {
                clearSongs();
                showToast(
                  t('songs.cleared'),
                  [{ label: t('common.undo'), onClick: () => useDiary.setState({ songs }) }],
                  { kind: 'gone' },
                );
              }}
            >
              <Trash weight="bold" /> {t('songs.clear')}
            </Button>
          )}
        </div>
        <Link
          to="/passport"
          aria-label={t('passport.title')}
          {...tip(t('passport.title'))}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-line-strong text-xl transition-[background-color,transform] hover:bg-line active:scale-96"
        >
          <IdentificationCard />
        </Link>
        <BackupButtons />
      </div>
      {/* Empty, it is still the front of a radio waiting for its stations. */}
      {tab === 'favorites' && (
        <>
          <PresetRow />
          <CitiesNow />
          {(favorites.length > 0 || tapes.length > 0) && (
            <TapeShelf chosen={tape} onChoose={setChosen} />
          )}
        </>
      )}
      {tab === 'songs' ? (
        <Songs />
      ) : stations.length > 0 ? (
        <>
          <p className="mt-7 text-sm text-muted">
            {tab === 'favorites' && tape && <strong className="text-text">{tape.name} · </strong>}
            {i18n.count('stations', stations.length)}
          </p>
          <div className="station-grid mt-4">
            {stations.map((station) => (
              <StationCard
                key={station.id}
                station={station}
                className="w-full! sm:w-full!"
                onPlay={() => toggle(station, stations)}
              />
            ))}
          </div>
        </>
      ) : tab === 'favorites' && tape ? (
        <p className="mt-7 text-pretty text-muted">{t('tape.empty')}</p>
      ) : (
        <Starters
          title={t(tab === 'favorites' ? 'library.empty' : 'library.recentsEmpty')}
          hint={t(tab === 'favorites' ? 'library.emptyHint' : 'library.recentsEmptyHint')}
        />
      )}
    </div>
  );
}
