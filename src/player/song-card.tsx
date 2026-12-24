import { MusicNotesSimple } from '@phosphor-icons/react';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { EASE_OUT } from '@/lib/motion';
import { Lookup } from '@/library/lookup';
import type { Track } from './now-playing';

const SWAP = {
  initial: { y: 14, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  exit: { y: -14, opacity: 0 },
  transition: { duration: 0.42, ease: EASE_OUT },
};

const nameOf = (track: Track) => `${track.artist}–${track.title}`;

/** The song on air, with its cover when there is one, and where to hear it again. */
export function SongCard({ track }: { track: Track | null }) {
  return (
    // Always there, so that a screen reader hears each new song.
    <div aria-live="polite" className="w-full">
      <AnimatePresence initial={false}>
        {track && (
          <motion.div
            className="song-card"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
          >
            <span className="song-cover">
              <AnimatePresence initial={false}>
                <motion.span
                  key={track.cover ?? 'none'}
                  className="absolute inset-0"
                  initial={{ opacity: 0, scale: 1.12 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, ease: EASE_OUT }}
                >
                  <Cover src={track.cover} />
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="relative min-w-0 flex-1 overflow-hidden text-left">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span key={nameOf(track)} className="block" {...SWAP}>
                  <span className="block truncate text-[17px] leading-snug font-semibold">
                    {track.title}
                  </span>
                  {track.artist && (
                    <span className="block truncate text-sm text-muted">{track.artist}</span>
                  )}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="flex shrink-0 gap-1.5">
              <Lookup song={track} />
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Cover({ src }: { src: string | undefined }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken)
    return (
      <span className="grid size-full place-items-center">
        <MusicNotesSimple weight="fill" />
      </span>
    );
  return (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      className="size-full object-cover"
      onError={() => setBroken(true)}
    />
  );
}

/** The song in one line, for the screens without controls. */
export function SongLine({ track, className }: { track: Track | null; className?: string }) {
  return (
    <p aria-live="polite" className={clsx('relative', className)}>
      <AnimatePresence initial={false} mode="popLayout">
        {track && (
          <motion.span key={nameOf(track)} className="line-clamp-2" {...SWAP}>
            {[track.artist, track.title].filter(Boolean).join(' · ')}
          </motion.span>
        )}
      </AnimatePresence>
    </p>
  );
}
