import { UsersThree } from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { IconButton } from '@/ui/button';
import { tip } from '@/ui/tooltip';
import { useTogether } from './store';

export function TogetherButton() {
  const { t } = useI18n();
  const { room, others, open } = useTogether();
  if (!room) {
    return (
      <IconButton label={t('together.title')} onClick={open}>
        <UsersThree />
      </IconButton>
    );
  }
  const n = others.length + 1;
  return (
    <button
      type="button"
      onClick={open}
      aria-label={`${t('together.title')}: ${n}`}
      {...tip(t('together.title'))}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-tuned/15 px-3 text-sm font-semibold text-tuned transition-transform active:scale-96 pointer-coarse:h-11"
    >
      <UsersThree weight="fill" className="text-lg" />
      <span className="tabular-nums">{n}</span>
    </button>
  );
}
