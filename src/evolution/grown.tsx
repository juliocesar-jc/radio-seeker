import { ArrowRight } from '@phosphor-icons/react';
import { animate, useInView } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useCatalogInfo } from '@/catalog/use-catalog';
import { useI18n } from '@/i18n';
import { EASE_OUT, isCalm } from '@/lib/motion';
import type { Copy } from './messages';

/** Counts from what there was to what there is, once it comes into sight. */
function Count({ from, to, more = false }: { from: number; to: number; more?: boolean }) {
  const { number } = useI18n();
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  const write = (n: number) => `${number(Math.round(n))}${more ? '+' : ''}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: counts once for each target.
  useEffect(() => {
    const element = ref.current;
    if (!element || !seen || isCalm()) return;
    const run = animate(from, to, {
      duration: 1.4,
      ease: EASE_OUT,
      onUpdate: (n) => {
        element.textContent = write(n);
      },
    });
    return () => run.stop();
  }, [seen, to]);
  return <span ref={ref}>{write(to)}</span>;
}

export function Grown({ copy }: { copy: Copy }) {
  const { number } = useI18n();
  const total = useCatalogInfo().data?.manifest.total;
  const items = [
    { label: copy.grownSources, from: 1, to: 6 },
    { label: copy.grownLanguages, from: 1, to: 6 },
    { label: copy.grownPages, from: 1, to: 5000, more: true },
    { label: copy.grownTests, from: 0, to: 700, more: true },
  ];
  return (
    <section>
      <h2 className="wide text-[clamp(1.6rem,4vw,2.6rem)] leading-tight">{copy.grown}</h2>
      {total && (
        <p className="mt-3 max-w-2xl text-lg text-muted text-pretty">
          {copy.grownHint.replace('{n}', number(total))}
        </p>
      )}
      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-9 lg:grid-cols-4">
        {items.map(({ label, from, to, more }) => (
          <div
            key={label}
            className="flex flex-col-reverse justify-end border-t border-line-strong pt-4"
          >
            <dt className="mt-2 text-[15px] text-muted text-pretty">{label}</dt>
            <dd className="narrow flex items-baseline gap-3 text-[clamp(2.75rem,6.6vw,4.75rem)] leading-none">
              <span className="flex items-center gap-1.5 text-[0.4em] text-muted">
                {number(from)} <ArrowRight weight="bold" className="text-[0.6em]" />
              </span>
              <Count from={from} to={to} more={more} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
