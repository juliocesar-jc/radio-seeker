import { TogetherButton } from '@/together/together-button';
import { CastButton } from './cast-button';
import { MiniWindow, MiniWindowButton } from './mini-window';
import type { Track } from './now-playing';
import { SleepButton } from './sleep-button';
import { Volume } from './transport';

/** What the dock has room for on a desktop. It comes in after the first paint. */
export default function PlayerTools({ track }: { track: Track | null }) {
  return (
    <>
      <TogetherButton />
      <CastButton />
      <SleepButton />
      <Volume />
      <MiniWindowButton />
      <MiniWindow track={track} />
    </>
  );
}
