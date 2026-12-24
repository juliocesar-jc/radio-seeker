import { Screencast } from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { IconButton } from '@/ui/button';
import { useCast } from './cast';
import { audio } from './store';

/** Only there when there is something to play on. */
export function CastButton() {
  const { t } = useI18n();
  const { available, connected } = useCast();
  if (!available && !connected) return null;
  return (
    <IconButton
      label={t(connected ? 'player.casting' : 'player.cast')}
      aria-pressed={connected}
      className="aria-pressed:text-tuned!"
      onClick={() => audio().cast()}
    >
      <Screencast weight={connected ? 'fill' : 'regular'} />
    </IconButton>
  );
}
