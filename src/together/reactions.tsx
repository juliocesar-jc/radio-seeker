import {
  DiscoBall,
  Fire,
  HandsClapping,
  Heart,
  type Icon,
  SmileyWink,
  Sparkle,
} from '@phosphor-icons/react';
import { type CSSProperties, useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { feel } from '@/lib/haptics';
import { IconButton } from '@/ui/button';
import { REACTIONS, type Reaction } from './protocol';
import { useTogether } from './store';

const LOOKS: Record<Reaction, { icon: Icon; color: string }> = {
  heart: { icon: Heart, color: 'oklch(0.66 0.21 25)' },
  fire: { icon: Fire, color: 'oklch(0.72 0.18 52)' },
  clap: { icon: HandsClapping, color: 'oklch(0.8 0.15 85)' },
  dance: { icon: DiscoBall, color: 'oklch(0.68 0.17 300)' },
  laugh: { icon: SmileyWink, color: 'oklch(0.74 0.16 145)' },
  wow: { icon: Sparkle, color: 'oklch(0.74 0.14 225)' },
};

export function ReactionBar() {
  const { t } = useI18n();
  const react = useTogether((s) => s.react);
  return (
    <fieldset className="flex justify-center gap-1">
      <legend className="sr-only">{t('together.react')}</legend>
      {REACTIONS.map((reaction) => {
        const { icon: Glyph, color } = LOOKS[reaction];
        return (
          <IconButton
            key={reaction}
            label={t(`together.${reaction}`)}
            onClick={() => {
              feel('tick');
              react(reaction);
            }}
          >
            <Glyph weight="fill" className="text-2xl" style={{ color }} />
          </IconButton>
        );
      })}
    </fieldset>
  );
}

const FLIGHT_MS = 2600;
const MAX_IN_AIR = 24;

type Flying = { n: number; reaction: Reaction; by: string; x: number; sway: number };

/** What people throw goes up over the whole page, wherever they are in it. */
export function Air() {
  const thrown = useTogether((s) => s.thrown);
  const [flying, setFlying] = useState<Flying[]>([]);
  useEffect(() => {
    if (!thrown) return;
    const one = { ...thrown, x: 12 + Math.random() * 76, sway: (Math.random() - 0.5) * 90 };
    setFlying((all) => [...all.slice(1 - MAX_IN_AIR), one]);
    setTimeout(() => setFlying((all) => all.filter((f) => f.n !== one.n)), FLIGHT_MS);
  }, [thrown]);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-80 overflow-hidden">
      {flying.map(({ n, reaction, by, x, sway }) => {
        const { icon: Glyph, color } = LOOKS[reaction];
        return (
          <span
            key={n}
            className="thrown"
            style={{ left: `${x}%`, color, '--sway': `${sway}px` } as CSSProperties}
          >
            <Glyph weight="fill" />
            <small>{by}</small>
          </span>
        );
      })}
    </div>
  );
}
