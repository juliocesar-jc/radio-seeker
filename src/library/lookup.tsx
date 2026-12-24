import { SpotifyLogo } from '@phosphor-icons/react';
import clsx from 'clsx';
import type { CSSProperties, ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { tip } from '@/ui/tooltip';
import type { Song } from './diary';

/** A ring and an arrow on red: how the app looks on a phone. */
const YouTubeMusicLogo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="16" fill="#f03" />
    <circle cx="16" cy="16" r="8.4" fill="none" stroke="#fff" strokeWidth="1.7" />
    <path d="M13.5 11.7v8.6l7-4.3z" fill="#fff" />
  </svg>
);

/** Where to look a song up. Only opened by the listener: nothing is sent on its own. */
const SERVICES: [name: string, url: (q: string) => string, logo: ReactNode, glow: string][] = [
  [
    'Spotify',
    (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`,
    <SpotifyLogo key="spotify" weight="fill" className="text-[#1ed760]" />,
    '#1ed760',
  ],
  [
    'YouTube Music',
    (q) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
    <YouTubeMusicLogo key="youtube" />,
    '#ff0033',
  ],
];

export function Lookup({
  song,
  small = false,
}: {
  song: Pick<Song, 'title' | 'artist'>;
  small?: boolean;
}) {
  const { t } = useI18n();
  return SERVICES.map(([name, url, logo, glow]) => {
    const label = t('songs.hearOn', { name });
    return (
      <a
        key={name}
        href={url([song.artist, song.title].filter(Boolean).join(' '))}
        target="_blank"
        rel="noreferrer noopener"
        aria-label={label}
        {...tip(label)}
        className={clsx('service', small && 'is-small')}
        style={{ '--brand': glow } as CSSProperties}
      >
        {logo}
      </a>
    );
  });
}
