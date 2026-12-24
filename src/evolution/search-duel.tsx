import { ArrowRight, MagnifyingGlass } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { catalog, openCatalog } from '@/catalog/client';
import { useQuery } from '@/catalog/use-catalog';
import { useI18n } from '@/i18n';
import { usePlayer } from '@/player/store';
import { StationRow } from '@/station/station-row';
import { Button, buttonStyles, Chip } from '@/ui/button';
import { LEGACY_PAGE, legacySearch, timed } from './legacy-search';
import { type Copy, fill } from './messages';

/** Searches people really type: a typo, a genre in a city, a city in another language. */
const EXAMPLES = ['curitba', 'jazz paris', 'munique', 'rock curitiba'];
const SHOWN = 5;

async function newSearch(q: string) {
  // The clock measures the search itself, as the catalog is loaded only once.
  await openCatalog();
  const { value, ms } = await timed(() => catalog.search({ q }, null));
  const stations = await catalog.hydrate([...value.rows.slice(0, SHOWN)]);
  return { total: value.rows.length, corrected: value.corrected, stations, ms };
}

function Side({
  name,
  headline,
  detail,
  busy,
  children,
}: {
  name: string;
  headline: string;
  detail?: string;
  busy: boolean;
  children?: ReactNode;
}) {
  return (
    <section
      aria-label={name}
      aria-busy={busy}
      className="flex min-w-0 flex-col rounded-3xl border border-line bg-surface p-5 sm:p-6"
    >
      <h3 className="text-sm font-semibold text-muted">{name}</h3>
      <div aria-live="polite" className={busy ? 'opacity-50 transition-opacity' : ''}>
        <p className="wide mt-2 text-2xl leading-tight text-balance">{headline}</p>
        <p className="mt-1 min-h-6 text-[15px] text-muted">{detail}</p>
      </div>
      {children}
    </section>
  );
}

export function SearchDuel({ copy }: { copy: Copy }) {
  const i18n = useI18n();
  const toggle = usePlayer((s) => s.toggle);
  const [text, setText] = useState(EXAMPLES[0] ?? '');
  const [query, setQuery] = useState(text);
  const before = useQuery(`old:${query}`, () => timed(() => legacySearch(query)));
  const after = useQuery(`new:${query}`, () => newSearch(query));

  const search = (value: string) => {
    const next = value.trim();
    if (!next) return;
    setText(next);
    setQuery(next);
  };

  const found = before.data?.value ?? [];
  const oldHeadline = () => {
    if (before.error) return copy.failed;
    if (!before.data) return copy.loading;
    if (!found.length) return copy.none;
    if (found.length >= LEGACY_PAGE) return fill(copy.oldMore, { n: LEGACY_PAGE });
    return fill(found.length === 1 ? copy.oldTotal_one : copy.oldTotal_other, { n: found.length });
  };
  const newDetail = after.data
    ? [
        fill(copy.time, { ms: i18n.number(after.data.ms) }),
        after.data.corrected && fill(copy.corrected, { query: after.data.corrected }),
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;

  return (
    <section>
      <h2 className="wide text-[clamp(1.6rem,4vw,2.6rem)] leading-tight text-balance">
        {copy.duel}
      </h2>
      <p className="mt-2 max-w-2xl text-muted text-pretty">{copy.duelHint}</p>
      <form
        className="mt-6 flex max-w-xl gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          search(text);
        }}
      >
        <label className="flex h-11 cursor-text min-w-0 flex-1 items-center gap-2.5 rounded-full border border-line-strong bg-surface px-4 focus-within:border-glow">
          <MagnifyingGlass className="shrink-0 text-lg text-muted" />
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-label={copy.query}
            enterKeyHint="search"
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none"
          />
        </label>
        <Button kind="solid" type="submit">
          {copy.run}
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-muted">{copy.try}</span>
        {EXAMPLES.map((example) => (
          <Chip key={example} active={example === query} onClick={() => search(example)}>
            {example}
          </Chip>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Side
          name={copy.old}
          busy={before.loading}
          headline={oldHeadline()}
          detail={
            before.data && !before.error
              ? fill(copy.time, { ms: i18n.number(before.data.ms) })
              : undefined
          }
        >
          {!before.error && found.length > 0 && (
            <ul className="mt-4 space-y-1">
              {found.slice(0, SHOWN).map((station) => (
                <li
                  key={station.stationuuid}
                  className="flex h-[76px] flex-col justify-center rounded-lg px-3 text-[15px]"
                >
                  <span className="truncate font-medium">{station.name}</span>
                  <span className="truncate text-sm text-muted">{station.country}</span>
                </li>
              ))}
            </ul>
          )}
        </Side>
        <Side
          name={copy.new}
          busy={after.loading}
          headline={
            after.data
              ? after.data.total
                ? i18n.count('stations', after.data.total)
                : copy.none
              : after.error
                ? i18n.t('common.retry')
                : copy.loading
          }
          detail={newDetail}
        >
          {after.data && after.data.total > 0 && (
            <>
              <div className="-mx-2 mt-4 space-y-1">
                {after.data.stations.map((station, _, all) => (
                  <StationRow
                    key={station.id}
                    station={station}
                    onPlay={() => toggle(station, all)}
                  />
                ))}
              </div>
              <Link
                to="/search"
                search={{ q: query }}
                className={`${buttonStyles()} mt-4 self-start`}
              >
                {copy.seeAll} <ArrowRight weight="bold" />
              </Link>
            </>
          )}
        </Side>
      </div>
    </section>
  );
}
