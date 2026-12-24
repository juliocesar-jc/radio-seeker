import { Compass, WarningCircle } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useI18n } from '@/i18n';
import { buttonStyles } from '@/ui/button';
import { Empty } from '@/ui/empty';
import { problemUrl, recordError } from './errors';
import { recover, startOver } from './update';
import { usePage } from './use-page';

export function NotFound() {
  const { t } = useI18n();
  usePage({ title: t('app.notFound'), path: '/', hidden: true });
  return (
    <Empty icon={<Compass />} title={t('app.notFound')} hint={t('app.notFoundHint')}>
      <Link to="/" className={buttonStyles('solid')}>
        {t('nav.globe')}
      </Link>
      <Link to="/search" className={buttonStyles()}>
        {t('nav.search')}
      </Link>
    </Empty>
  );
}

/** Plain links on purpose: after a crash, a fresh page is the safest way out. */
export function Failure({ error }: { error: unknown }) {
  const { t } = useI18n();
  useEffect(() => {
    recordError(error);
    void recover();
  }, [error]);
  return (
    <Empty icon={<WarningCircle />} title={t('app.failure')} hint={t('app.failureHint')}>
      <a
        href="/"
        className={buttonStyles('solid')}
        onClick={(event) => {
          event.preventDefault();
          void startOver('/');
        }}
      >
        {t('app.restart')}
      </a>
      <a href={problemUrl()} target="_blank" rel="noreferrer noopener" className={buttonStyles()}>
        {t('settings.problem')}
      </a>
    </Empty>
  );
}
