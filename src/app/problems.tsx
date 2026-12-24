import { Compass, WarningCircle } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { useI18n } from '@/i18n';
import { buttonStyles } from '@/ui/button';
import { Empty } from '@/ui/empty';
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
export function Failure() {
  const { t } = useI18n();
  return (
    <Empty icon={<WarningCircle />} title={t('app.failure')} hint={t('app.failureHint')}>
      <a href="/" className={buttonStyles('solid')}>
        {t('app.restart')}
      </a>
    </Empty>
  );
}
