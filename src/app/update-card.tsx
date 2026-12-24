import { ArrowsClockwise, X } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useI18n } from '@/i18n';
import { SPRINGS } from '@/lib/motion';
import { Button, IconButton } from '@/ui/button';
import { useUpdate } from './update';

/** Stays until it is answered. After "later", the settings button keeps the offer. */
export function UpdateCard() {
  const { t } = useI18n();
  const apply = useUpdate((s) => s.apply);
  const [declined, setDeclined] = useState<unknown>(null);
  const [going, setGoing] = useState(false);
  return (
    <AnimatePresence>
      {apply && apply !== declined && (
        <motion.section
          aria-label={t('update.ready')}
          role="status"
          className="update-card"
          initial={{ opacity: 0, y: -28, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.96 }}
          transition={SPRINGS.move}
        >
          <img src="/icon.svg" alt="" className="size-9 max-sm:hidden" />
          <div className="min-w-0 flex-1">
            <p className="leading-tight font-semibold text-balance">{t('update.ready')}</p>
            <p className="mt-0.5 text-[13px] text-pretty text-muted">{t('update.hint')}</p>
          </div>
          <Button
            kind="solid"
            className="shrink-0"
            disabled={going}
            onClick={() => {
              setGoing(true);
              apply();
            }}
          >
            <ArrowsClockwise weight="bold" className={going ? 'animate-spin' : ''} />
            {t('update.apply')}
          </Button>
          <IconButton size="sm" label={t('update.later')} onClick={() => setDeclined(() => apply)}>
            <X weight="bold" />
          </IconButton>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
