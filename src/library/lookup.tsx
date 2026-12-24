import type { Song } from './diary';

/** Where to look a song up. Only opened by the listener: nothing is sent on its own. */
const SERVICES = [
  ['Spotify', (q: string) => `https://open.spotify.com/search/${encodeURIComponent(q)}`],
  ['YouTube Music', (q: string) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`],
] as const;

export function Lookup({ song }: { song: Pick<Song, 'title' | 'artist'> }) {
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
