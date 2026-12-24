import { useI18n } from '@/i18n';
import { tip } from '@/ui/tooltip';
// The brands' own files, as they publish them: never redrawn or recoloured.
import spotify from './brands/spotify.svg';
import youtubeMusic from './brands/youtube-music.svg';
import type { Song } from './diary';

/** Where to look a song up. Only opened by the listener: nothing is sent on its own. */
const SERVICES: [name: string, url: (q: string) => string, logo: string][] = [
  ['Spotify', (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`, spotify],
  [
    'YouTube Music',
    (q) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
    youtubeMusic,
  ],
];

export function Lookup({ song }: { song: Pick<Song, 'title' | 'artist'> }) {
  const { t } = useI18n();
  return SERVICES.map(([name, url, logo]) => {
    const label = t('songs.hearOn', { name });
    return (
      <a
        key={name}
        href={url([song.artist, song.title].filter(Boolean).join(' '))}
        target="_blank"
        rel="noreferrer noopener"
        aria-label={label}
        {...tip(label)}
        className="service"
      >
        <img src={logo} alt="" draggable={false} />
      </a>
    );
  });
}
