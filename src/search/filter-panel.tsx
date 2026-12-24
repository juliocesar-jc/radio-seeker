import { Check, MagnifyingGlass } from '@phosphor-icons/react';
import clsx from 'clsx';
import { type ReactNode, useMemo, useState } from 'react';
import type { Facets } from '@/catalog/engine';
import { BITRATES, type Filters, RADII_KM } from '@/catalog/filters';
import { CODECS, SOURCES, type Source } from '@/catalog/format';
import { GENRE_IDS } from '@/catalog/genres';
import { fold } from '@/catalog/text';
import { useI18n } from '@/i18n';
import { usePosition } from '@/lib/use-position';
import { SwitchRow } from '@/settings/switch-row';
import { Chip } from '@/ui/button';
import { Flag } from '@/ui/flag';
import { showToast } from '@/ui/toast';

export const SOURCE_NAMES: Record<Source, string> = {
  'radio-browser': 'Radio Browser',
  lautfm: 'laut.fm',
  somafm: 'SomaFM',
  radioking: 'RadioKing',
  xiph: 'Xiph Icecast',
  radioparadise: 'Radio Paradise',
};

export function toggled<T>(list: T[] | undefined, value: T): T[] | undefined {
  const next = list?.includes(value) ? list.filter((v) => v !== value) : [...(list ?? []), value];
  return next.length ? next : undefined;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-5 last:border-0">
      <h3 className="mb-3 text-[15px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

interface Option {
  value: string;
  label: string;
  count: number;
  icon?: ReactNode;
}

const COLLAPSED = 7;

/** Options ranked by how many results they would give, with what is selected kept on top. */
function OptionList({
  options,
  selected,
  onToggle,
  searchable = false,
}: {
  options: Option[];
  selected: readonly string[] | undefined;
  onToggle: (value: string) => void;
  searchable?: boolean;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const [all, setAll] = useState(false);
  const [find, setFind] = useState('');
  const ranked = useMemo(() => {
    const on = (o: Option) => Number(selected?.includes(o.value) ?? false);
    return options
      .filter((o) => o.count > 0 || on(o))
      .sort((a, b) => on(b) - on(a) || b.count - a.count);
  }, [options, selected]);
  const needle = fold(find);
  const matching = needle ? ranked.filter((o) => fold(o.label).includes(needle)) : ranked;
  const visible =
    all || needle
      ? matching.slice(0, 80)
      : matching.slice(0, Math.max(COLLAPSED, selected?.length ?? 0));

  return (
    <div>
      {searchable && ranked.length > COLLAPSED && (
        <label className="mb-2 flex h-10 cursor-text items-center gap-2 rounded-full border border-line bg-bg/50 px-3.5 focus-within:border-line-strong">
          <MagnifyingGlass className="text-faint" />
          <input
            value={find}
            onChange={(event) => setFind(event.target.value)}
            placeholder={t('filter.find')}
            aria-label={t('filter.find')}
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
          />
        </label>
      )}
      <ul
        className={clsx(
          'space-y-0.5',
          (all || needle) && 'max-h-72 overflow-y-auto overscroll-contain',
        )}
      >
        {visible.map((option) => {
          const active = selected?.includes(option.value) ?? false;
          return (
            <li key={option.value}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onToggle(option.value)}
                className="flex min-h-9 pointer-coarse:min-h-11 w-full items-center gap-2.5 rounded-xl px-1.5 text-left text-[15px] transition-colors hover:bg-line"
              >
                <span
                  className={clsx(
                    'grid size-5 shrink-0 place-items-center rounded-md border text-xs transition-colors',
                    active ? 'border-transparent bg-glow text-on-glow' : 'border-faint',
                  )}
                >
                  {active && <Check weight="bold" />}
                </span>
                {option.icon}
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                <span className="narrow text-sm text-muted">{i18n.number(option.count)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!needle && ranked.length > COLLAPSED && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-1 h-9 px-1.5 text-sm font-semibold text-muted hover:text-text hover:underline"
        >
          {t(all ? 'filter.showLess' : 'filter.showMore')}
        </button>
      )}
    </div>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function FilterPanel({
  filters,
  facets,
  onChange,
}: {
  filters: Filters;
  facets: Facets | null;
  onChange: (patch: Partial<Filters>) => void;
}) {
  const i18n = useI18n();
  const { t } = i18n;
  const { position, request } = usePosition();

  const setNear = async (km: number | undefined) => {
    if (km !== undefined && !position) {
      const found = await request();
      if (typeof found === 'string')
        return showToast(t(found === 'denied' ? 'filter.nearDenied' : 'filter.nearUnknown'));
    }
    onChange({ near: km });
  };

  return (
    <div>
      <Group title={t('filter.genre')}>
        <OptionList
          selected={filters.genre}
          onToggle={(id) =>
            onChange({ genre: toggled(filters.genre, id as (typeof GENRE_IDS)[number]) })
          }
          options={GENRE_IDS.map((id) => ({
            value: id,
            label: t(`genre.${id}`),
            count: facets?.genre[id] ?? 0,
          }))}
        />
        <div className="mt-2 border-t border-line pt-2">
          <OptionList
            selected={filters.unstyled ? ['unstyled'] : undefined}
            onToggle={() => onChange({ unstyled: !filters.unstyled || undefined })}
            options={[
              { value: 'unstyled', label: t('filter.unstyled'), count: facets?.unstyled ?? 0 },
            ]}
          />
        </div>
      </Group>
      <Group title={t('filter.country')}>
        <OptionList
          searchable
          selected={filters.country}
          onToggle={(code) =>
            onChange({ country: toggled(filters.country, code), place: undefined })
          }
          options={[
            ...new Set([...Object.keys(facets?.country ?? {}), ...(filters.country ?? [])]),
          ].map((code) => ({
            value: code,
            label: i18n.country(code),
            count: facets?.country[code] ?? 0,
            icon: <Flag code={code} />,
          }))}
        />
      </Group>
      <Group title={t('filter.lang')}>
        <OptionList
          searchable
          selected={filters.lang}
          onToggle={(code) => onChange({ lang: toggled(filters.lang, code) })}
          options={[...new Set([...Object.keys(facets?.lang ?? {}), ...(filters.lang ?? [])])].map(
            (code) => ({
              value: code,
              label: i18n.language(code),
              count: facets?.lang[code] ?? 0,
            }),
          )}
        />
      </Group>
      <Group title={t('filter.near')}>
        <div className="flex flex-wrap gap-2">
          <Chip active={filters.near === undefined} onClick={() => void setNear(undefined)}>
            {t('filter.nearOff')}
          </Chip>
          {RADII_KM.map((km) => (
            <Chip key={km} active={filters.near === km} onClick={() => void setNear(km)}>
              {t('filter.nearValue', { n: km })}
            </Chip>
          ))}
        </div>
        <p className="mt-2.5 text-[13px] text-faint">{t('filter.nearPrivacy')}</p>
      </Group>
      <Group title={t('filter.hour')}>
        <div className="grid grid-cols-6 gap-1.5">
          {HOURS.map((h) => (
            <button
              key={h}
              type="button"
              aria-pressed={filters.hour === h}
              aria-label={i18n.hour(h)}
              onClick={() => onChange({ hour: filters.hour === h ? undefined : h })}
              className={clsx(
                'narrow h-9 pointer-coarse:h-11 rounded-xl text-[15px] transition-colors',
                filters.hour === h
                  ? 'bg-text text-bg'
                  : h >= 6 && h < 18
                    ? 'bg-glow/15 hover:bg-glow/30'
                    : 'bg-line text-muted hover:text-text',
              )}
            >
              {String(h).padStart(2, '0')}
            </button>
          ))}
        </div>
      </Group>
      <Group title={t('filter.quality')}>
        <div className="flex flex-wrap gap-2">
          <Chip active={!filters.bitrate} onClick={() => onChange({ bitrate: undefined })}>
            {t('filter.anyQuality')}
          </Chip>
          {BITRATES.map((kbps) => (
            <Chip
              key={kbps}
              active={filters.bitrate === kbps}
              onClick={() => onChange({ bitrate: kbps })}
            >
              {kbps} kbps
            </Chip>
          ))}
        </div>
      </Group>
      <Group title={t('filter.codec')}>
        <OptionList
          selected={filters.codec}
          onToggle={(codec) =>
            onChange({ codec: toggled(filters.codec, codec as (typeof CODECS)[number]) })
          }
          options={CODECS.filter((c) => c !== 'OTHER').map((codec) => ({
            value: codec,
            label: codec,
            count: facets?.codec[codec] ?? 0,
          }))}
        />
      </Group>
      <Group title={t('filter.source')}>
        <OptionList
          selected={filters.source}
          onToggle={(source) => onChange({ source: toggled(filters.source, source as Source) })}
          options={SOURCES.map((source) => ({
            value: source,
            label: SOURCE_NAMES[source],
            count: facets?.source[source] ?? 0,
          }))}
        />
      </Group>
      <div className="space-y-4 py-5">
        <SwitchRow
          label={t('filter.exact')}
          checked={filters.exact ?? false}
          onChange={(on) => onChange({ exact: on || undefined })}
        />
        <SwitchRow
          label={t('filter.insecure')}
          checked={filters.insecure ?? false}
          onChange={(on) => onChange({ insecure: on || undefined })}
        />
      </div>
    </div>
  );
}
