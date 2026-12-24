import {
  ArrowsHorizontal,
  Fingerprint,
  GlobeHemisphereWest,
  type Icon,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useI18n } from '@/i18n';
import type { MessageKey } from '@/i18n/pt';
import { SPRINGS } from '@/lib/motion';
import { useSettings } from '@/settings/store';
import { useToastUp } from '@/ui/toast';

const STEPS: { icon: Icon; text: MessageKey }[] = [
  { icon: GlobeHemisphereWest, text: 'guide.spin' },
  { icon: Fingerprint, text: 'guide.light' },
  { icon: ArrowsHorizontal, text: 'guide.dial' },
];

/** The listener did what a step asks for, in whatever order. */
export function learn(step: number) {
  const { guide, update } = useSettings.getState();
  if (guide === step) update({ guide: step + 1 });
}

export const useGuiding = () => useSettings((s) => s.guide < STEPS.length);

/** Three lines on the first visit. Each one leaves by itself once it is done. */
export function Guide() {
  const { t } = useI18n();
  const guide = useSettings((s) => s.guide);
  const update = useSettings((s) => s.update);
  // One thing at a time: the guide waits for the note in front of it to go.
  const noted = useToastUp();
  const step = noted ? undefined : STEPS[guide];
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {step && (
        <motion.div
          key={guide}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={SPRINGS.move}
          className="guide mx-auto mb-2 flex w-fit max-w-[calc(100vw-1.25rem)] items-center gap-3 rounded-full bg-text py-1 pr-1.5 pl-4 text-bg"
        >
          <step.icon weight="bold" className="guide-icon shrink-0 text-xl" data-step={guide} />
          <p className="min-w-0 text-[15px] leading-tight font-semibold" aria-live="polite">
            {t(step.text)}
          </p>
          <span className="flex shrink-0 gap-1" aria-hidden="true">
            {STEPS.map(({ text }, i) => (
              <i
                key={text}
                className="size-1.5 rounded-full bg-current"
                style={{ opacity: i === guide ? 1 : 0.35 }}
              />
            ))}
          </span>
          <button
            type="button"
            onClick={() => update({ guide: STEPS.length })}
            className="h-9 shrink-0 rounded-full px-3 text-sm font-semibold underline underline-offset-4 pointer-coarse:h-11"
          >
            {t('guide.skip')}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
