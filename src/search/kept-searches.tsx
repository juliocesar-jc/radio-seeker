import { BookmarkSimple, ClockCounterClockwise } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import type { Filters } from '@/catalog/filters';
import { useI18n } from '@/i18n';
import { Chip } from '@/ui/button';
import { searchKey, useSearches } from './searches';

/** One tap back to a search: the saved ones, and the last ones made. */
export function KeptSearches({
  name,
  onPick,
}: {
  name: (filters: Filters) => string;
  onPick: (filters: Filters) => void;
}) {
  const { t } = useI18n();
  const { recent, saved, forget } = useSearches();
  const known = new Set(saved.map(searchKey));
  const fresh = recent.filter((f) => !known.has(searchKey(f)));
  if (!saved.length && !fresh.length) return null;
  const row = (icon: ReactNode, label: string, list: Filters[], end?: ReactNode) =>
    list.length > 0 && (
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 inline-flex items-center gap-1.5 text-sm font-semibold text-muted">
          {icon} {label}
        </span>
        {list.map((filters) => (
          <Chip key={searchKey(filters)} onClick={() => onPick(filters)}>
            <span className="max-w-64 truncate">{name(filters)}</span>
          </Chip>
        ))}
        {end}
      </div>
    );
  return (
    <div className="mx-auto mt-4 max-w-3xl space-y-2.5">
      {row(<BookmarkSimple weight="fill" />, t('search.saved'), saved)}
      {row(
        <ClockCounterClockwise />,
        t('search.recent'),
        fresh,
        <button
          type="button"
          onClick={forget}
          className="min-h-10 px-2 text-sm font-semibold text-muted hover:text-text hover:underline pointer-coarse:min-h-11"
        >
          {t('common.clear')}
        </button>,
      )}
    </div>
  );
}
