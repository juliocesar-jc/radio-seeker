import { Heart, NotePencil } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { useI18n } from '@/i18n';
import { IconButton } from '@/ui/button';
import { Empty } from '@/ui/empty';
import { type Song, useDiary } from './diary';

/** Where to look a song up. Only opened by the listener: nothing is sent on its own. */
const SERVICES = [
  ['Spotify', (q: string) => `https://open.spotify.com/search/${encodeURIComponent(q)}`],
  ['YouTube Music', (q: string) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`],
] as const;

function byDay(songs: Song[]): [day: string, songs: Song[]][] {
  const days = new Map<string, Song[]>();
  for (const song of songs) {
    const day = new Date(song.at).toDateString();
    days.set(day, [...(days.get(day) ?? []), song]);
  }
  return [...days];
}

export function Songs() {
  const i18n = useI18n();
  const { t } = i18n;
  const songs = useDiary((s) => s.songs);
  const keep = useDiary((s) => s.keep);
  if (!songs.length)
    return <Empty icon={<NotePencil />} title={t('songs.empty')} hint={t('songs.emptyHint')} />;
  return (
    <div className="mt-8 max-w-4xl space-y-10">
      {byDay(songs).map(([day, list]) => (
        <section key={day}>
          <h2 className="wide mb-2 text-lg">{i18n.date(new Date(day))}</h2>
          <ul>
            {list.map((song) => (
              <li
                key={`${song.at}-${song.title}`}
                className="flex items-center gap-3 border-b border-line py-2.5 last:border-0"
              >
                <span className="narrow w-13 shrink-0 text-lg text-muted">
                  {i18n.time(new Date(song.at))}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{song.title}</p>
                  <p className="truncate text-[13px] text-muted">
                    {song.artist && `${song.artist} · `}
                    <Link
                      to="/station/$id"
                      params={{ id: song.stationId }}
                      className="hover:underline"
                    >
                      {song.station}
                    </Link>
                  </p>
                  <p className="mt-1 flex gap-4 text-[13px] text-muted sm:hidden">
                    <Lookup song={song} />
                  </p>
                </div>
                <span className="flex gap-5 text-[13px] text-muted max-sm:hidden">
                  <Lookup song={song} />
                </span>
                <IconButton
                  size="sm"
                  label={t(song.kept ? 'songs.unkeep' : 'songs.keep')}
                  aria-pressed={song.kept}
                  className="aria-pressed:text-needle!"
                  onClick={() => keep(song)}
                >
                  <Heart weight={song.kept ? 'fill' : 'regular'} />
                </IconButton>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Lookup({ song }: { song: Song }) {
  return SERVICES.map(([name, url]) => (
    <a
      key={name}
      href={url([song.artist, song.title].filter(Boolean).join(' '))}
      target="_blank"
      rel="noreferrer noopener"
      className="py-1 hover:text-text hover:underline"
    >
      {name}
    </a>
  ));
}
