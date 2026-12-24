import { ClockCounterClockwise, Heart, Shuffle, Trash } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { usePlayer } from '@/player/store';
import { StationCard } from '@/station/station-card';
import { Button, buttonStyles } from '@/ui/button';
import { Empty } from '@/ui/empty';
import { Segmented } from '@/ui/segmented';
import { showToast } from '@/ui/toast';
import { BackupButtons } from './backup-buttons';
import { CitiesNow } from './cities-now';
import { useDiary } from './diary';
import { PresetRow } from './preset-row';
import { Songs } from './songs';
import { useLibrary } from './store';

type Tab = 'favorites' | 'recents' | 'songs';

export function LibraryPage() {
  const i18n = useI18n();
  const { t } = i18n;
  const { favorites, recents, clearRecents } = useLibrary();
  const { toggle, play } = usePlayer();
  const songs = useDiary((s) => s.songs);
  const clearSongs = useDiary((s) => s.clear);
  const [tab, setTab] = useState<Tab>('favorites');
  const stations = tab === 'favorites' ? favorites : recents;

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
                showToast(t('library.recentsCleared'), [
                  { label: t('common.undo'), onClick: () => useLibrary.setState({ recents }) },
                ]);
              }}
            >
              <Trash weight="bold" /> {t('library.clearRecents')}
            </Button>
          )}
          {tab === 'songs' && songs.some((s) => !s.kept) && (
            <Button
              onClick={() => {
                clearSongs();
                showToast(t('songs.cleared'), [
                  { label: t('common.undo'), onClick: () => useDiary.setState({ songs }) },
                ]);
              }}
            >
              <Trash weight="bold" /> {t('songs.clear')}
            </Button>
          )}
        </div>
        <BackupButtons />
      </div>
      {/* Empty, it is still the front of a radio waiting for its stations. */}
      {tab === 'favorites' && (
        <>
          <PresetRow />
          <CitiesNow />
        </>
      )}
      {tab === 'songs' ? (
        <Songs />
      ) : stations.length > 0 ? (
        <>
          <p className="mt-7 text-sm text-muted">{i18n.count('stations', stations.length)}</p>
          <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(145px,1fr))] gap-x-4 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(175px,1fr))] sm:gap-x-6">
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
      ) : (
        <Empty
          icon={tab === 'favorites' ? <Heart weight="fill" /> : <ClockCounterClockwise />}
          title={t(tab === 'favorites' ? 'library.empty' : 'library.recentsEmpty')}
          hint={t(tab === 'favorites' ? 'library.emptyHint' : 'library.recentsEmptyHint')}
        >
          <Link to="/discover" className={buttonStyles('solid')}>
            {t('library.explore')}
          </Link>
        </Empty>
      )}
    </div>
  );
}
