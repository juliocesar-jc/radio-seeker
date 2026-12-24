import {
  Alarm,
  AppWindow,
  ArrowsClockwise,
  Broadcast,
  CassetteTape,
  CloudSun,
  FloppyDisk,
  type Icon,
  Keyboard,
  MusicNotes,
  Record as RecordIcon,
  ShareNetwork,
  ShieldCheck,
  SlidersHorizontal,
  SunHorizon,
  UsersThree,
  Vibrate,
  WifiSlash,
} from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import clsx from 'clsx';
import { motion } from 'motion/react';
import { EASE_OUT } from '@/lib/motion';
import type { Copy } from './messages';

interface Piece {
  picture: string;
  title: keyof Copy;
  text: keyof Copy;
  to: '/' | '/discover' | '/car' | '/tv' | '/passport';
  /** Columns out of four, and the shape of the picture on a phone. */
  className: string;
  shape: string;
}

/** What had no equal in the first version. Each picture leads to the real thing. */
const PIECES: Piece[] = [
  {
    picture: 'tower',
    title: 'towerTitle',
    text: 'towerText',
    to: '/',
    className: 'lg:col-span-3',
    shape: 'aspect-16/10',
  },
  {
    picture: 'player',
    title: 'playerTitle',
    text: 'playerText',
    to: '/discover',
    className: 'lg:col-span-1',
    shape: 'aspect-4/5 lg:aspect-auto lg:flex-1',
  },
  {
    picture: 'disc',
    title: 'hourTitle',
    text: 'hourText',
    to: '/discover',
    className: 'lg:col-span-2',
    shape: 'aspect-16/10',
  },
  {
    picture: 'focus',
    title: 'focusTitle',
    text: 'focusText',
    to: '/discover',
    className: 'lg:col-span-2',
    shape: 'aspect-16/10',
  },
  {
    picture: 'passport',
    title: 'passportTitle',
    text: 'passportText',
    to: '/passport',
    className: 'lg:col-span-1',
    shape: 'aspect-4/5 lg:aspect-auto lg:flex-1',
  },
  {
    picture: 'car',
    title: 'carTitle',
    text: 'carText',
    to: '/car',
    className: 'lg:col-span-3',
    shape: 'aspect-[844/390]',
  },
  {
    picture: 'tv',
    title: 'tvTitle',
    text: 'tvText',
    to: '/tv',
    className: 'lg:col-span-4',
    shape: 'aspect-16/10 lg:aspect-2/1',
  },
];

const MORE: [icon: Icon, text: keyof Copy][] = [
  [UsersThree, 'moreTogether'],
  [ShareNetwork, 'morePoster'],
  [CassetteTape, 'moreTapes'],
  [RecordIcon, 'moreRecord'],
  [SlidersHorizontal, 'moreSound'],
  [Broadcast, 'moreCast'],
  [MusicNotes, 'moreMusic'],
  [Alarm, 'moreAlarm'],
  [SunHorizon, 'moreSunrise'],
  [CloudSun, 'moreWeather'],
  [Keyboard, 'moreMemories'],
  [Vibrate, 'moreTouch'],
  [AppWindow, 'moreWindow'],
  [WifiSlash, 'moreOffline'],
  [FloppyDisk, 'moreBackup'],
  [ArrowsClockwise, 'moreUpdate'],
  [ShieldCheck, 'morePrivacy'],
];

export function Newcomers({ copy }: { copy: Copy }) {
  return (
    <section>
      <h2 className="wide text-[clamp(1.6rem,4vw,2.6rem)] leading-tight">{copy.newcomers}</h2>
      <p className="mt-3 max-w-2xl text-lg text-muted text-pretty">{copy.newcomersHint}</p>
      <ul className="mt-8 grid gap-x-5 gap-y-10 lg:grid-cols-4">
        {PIECES.map(({ picture, title, text, to, className, shape }) => (
          <motion.li
            key={picture}
            className={className}
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: EASE_OUT }}
          >
            <Link to={to} className="group flex h-full flex-col">
              <span
                className={clsx(
                  'relative block overflow-hidden rounded-3xl border border-line bg-surface',
                  shape,
                )}
              >
                <img
                  src={`/evolution/${picture}.webp`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 size-full object-cover object-top transition-transform duration-700 ease-out-soft group-hover:scale-[1.03]"
                />
              </span>
              <span className="mt-4 block text-lg leading-tight font-semibold group-hover:underline">
                {copy[title]}
              </span>
              <span className="mt-1 block max-w-prose text-[15px] text-muted text-pretty">
                {copy[text]}
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>
      <h3 className="wide mt-16 text-xl sm:text-2xl">{copy.more}</h3>
      <ul className="mt-5 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {MORE.map(([MoreIcon, text]) => (
          <li key={text} className="flex items-center gap-3.5 border-t border-line py-3.5">
            <MoreIcon className="shrink-0 text-2xl text-tuned" aria-hidden="true" />
            <span className="text-pretty">{copy[text]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
