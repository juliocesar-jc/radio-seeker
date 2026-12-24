import { ArrowsClockwise, WifiSlash } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { recover, startOver, useUpdate } from '@/app/update';
import { useI18n } from '@/i18n';
import { Button } from './button';
import { Empty } from './empty';

export function CatalogError() {
  const { t } = useI18n();
  const newer = useUpdate((s) => s.apply !== null);
  const [going, setGoing] = useState(false);
  // An old page asks for files that the new version replaced.
  useEffect(() => void recover(), []);
  return (
    <div className="pt-24">
      <Empty
        icon={<WifiSlash />}
        title={t('catalog.error')}
        hint={t(newer ? 'update.ready' : 'catalog.errorHint')}
      >
        <Button
          kind="solid"
          disabled={going}
          onClick={() => {
            setGoing(true);
            void startOver();
          }}
        >
          <ArrowsClockwise weight="bold" className={going ? 'animate-spin' : ''} />
          {t(newer ? 'update.apply' : 'common.retry')}
        </Button>
      </Empty>
    </div>
  );
}
