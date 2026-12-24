import { ArrowSquareOut, Check, GlobeHemisphereWest, Minus } from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { usePage } from '@/app/use-page';
import { useI18n } from '@/i18n';
import { buttonStyles } from '@/ui/button';
import { Segmented } from '@/ui/segmented';
import { Grown } from './grown';
import { COPY, type Copy, fill } from './messages';
import { NeedleCompare } from './needle-compare';
import { Newcomers } from './newcomers';
import { SearchDuel } from './search-duel';

type Screen = 'home' | 'search' | 'mobile';
type Cell = keyof Copy | number | boolean;

/** Includes what got heavier or went away: a comparison that only wins is an ad. */
const CHANGES: [label: keyof Copy, before: Cell, after: Cell][] = [
  ['sources', 1, 6],
  ['scope', 'scopeOld', 'scopeNew'],
  ['filters', false, 'filtersNew'],
  ['map', false, 'mapNew'],
  ['languages', 'languagesOld', 'languagesNew'],
  ['themes', 'themesOld', 'themesNew'],
  ['track', false, 'trackNew'],
  ['sleep', false, true],
  ['install', false, true],
  ['checked', 'checkedOld', 'checkedNew'],
  ['stops', 'stopsOld', 'stopsNew'],
  ['controls', 'controlsOld', 'controlsNew'],
  ['edit', true, false],
  ['weight', 'weightOld', 'weightNew'],
];

function CellValue({ value, copy }: { value: Cell; copy: Copy }) {
  if (typeof value === 'number') return <span className="narrow text-2xl">{value}</span>;
  if (typeof value === 'string') return copy[value];
  const Icon = value ? Check : Minus;
  return (
    <span className={`inline-flex items-center gap-1.5 ${value ? '' : 'text-faint'}`}>
      <Icon weight="bold" aria-hidden="true" /> {value ? copy.yes : copy.no}
    </span>
  );
}

export function EvolutionPage() {
  const { locale } = useI18n();
  const copy = COPY[locale];
  usePage({ title: COPY[locale].title, description: COPY[locale].intro, path: '/evolution' });
  const [screen, setScreen] = useState<Screen>(() =>
    matchMedia('(max-width: 639px)').matches ? 'mobile' : 'home',
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-16 px-5 pt-8 pb-dock sm:space-y-24 sm:px-8">
      <section>
        <h1 className="wide text-[clamp(2.2rem,7vw,4.2rem)] leading-none text-balance">
          {copy.title}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted text-pretty">{copy.intro}</p>
        <div className="mt-7 mb-5 w-full max-w-sm">
          <Segmented
            label={copy.screen}
            value={screen}
            onChange={setScreen}
            options={[
              { value: 'home', label: copy.home },
              { value: 'search', label: copy.search },
              { value: 'mobile', label: copy.mobile },
            ]}
          />
        </div>
        <NeedleCompare
          key={screen}
          portrait={screen === 'mobile'}
          before={{
            src: `/evolution/old-${screen}.jpg`,
            alt: fill(copy.beforeAlt, { screen: copy[screen] }),
          }}
          after={{
            src: `/evolution/new-${screen}.jpg`,
            alt: fill(copy.afterAlt, { screen: copy[screen] }),
          }}
          labels={[copy.before, copy.after]}
          sliderLabel={copy.slider}
        />
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {/* A page of its own, outside this router. */}
          <a href="/old" target="_blank" rel="noopener" className={buttonStyles()}>
            <ArrowSquareOut weight="bold" /> {copy.openOld}
          </a>
          <Link to="/" className={buttonStyles('solid')}>
            <GlobeHemisphereWest weight="fill" /> {copy.openNew}
          </Link>
        </div>
      </section>

      <Grown copy={copy} />
      <Newcomers copy={copy} />
      <SearchDuel copy={copy} />

      <section>
        <h2 className="wide text-[clamp(1.6rem,4vw,2.6rem)] leading-tight">{copy.changes}</h2>
        <table className="mt-6 w-full table-fixed border-collapse text-left text-[15px] sm:text-base">
          <thead>
            <tr className="border-b border-line-strong text-sm text-muted">
              <td className="w-[30%] max-sm:hidden" />
              <th scope="col" className="py-3 pr-4 font-semibold">
                {copy.old}
              </th>
              <th scope="col" className="py-3 font-semibold">
                {copy.new}
              </th>
            </tr>
          </thead>
          {CHANGES.map(([label, before, after]) => (
            <tbody key={label} className="border-b border-line align-top">
              {/* On phones the label gets a line of its own, so values keep half the width each. */}
              <tr className="sm:hidden">
                <th scope="rowgroup" colSpan={2} className="pt-3 pb-1 font-semibold">
                  {copy[label]}
                </th>
              </tr>
              <tr>
                <th scope="row" className="py-4 pr-4 font-semibold max-sm:hidden">
                  {copy[label]}
                </th>
                <td className="pr-4 pb-3 text-muted sm:pt-4 sm:pb-4">
                  <CellValue value={before} copy={copy} />
                </td>
                <td className="pb-3 sm:pt-4 sm:pb-4">
                  <CellValue value={after} copy={copy} />
                </td>
              </tr>
            </tbody>
          ))}
        </table>
      </section>
    </div>
  );
}
