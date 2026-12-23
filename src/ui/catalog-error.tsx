import { WifiSlash } from '@phosphor-icons/react';
import { useI18n } from '@/i18n';
import { Button } from './button';
import { Empty } from './empty';

export function CatalogError() {
  const { t } = useI18n();
  return (
    <div className="pt-24">
      <Empty icon={<WifiSlash />} title={t('catalog.error')} hint={t('catalog.errorHint')}>
        <Button kind="solid" onClick={() => location.reload()}>
          {t('common.retry')}
        </Button>
      </Empty>
    </div>
  );
}
