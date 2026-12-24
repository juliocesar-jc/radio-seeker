import { useVirtualizer, useWindowVirtualizer, type Virtualizer } from '@tanstack/react-virtual';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { catalog, useCatalogAge } from '@/catalog/client';
import type { Station } from '@/catalog/format';
import { playFromRows } from './play';
import { StationRow, StationRowSkeleton } from './station-row';

const ROW_HEIGHT = 80;
const MIN_COLUMN = 330;

/** Loads names, logos and URLs only for what is on screen, and remembers what it has seen. */
function useVisibleStations(rows: Int32Array, first: number, last: number): Map<number, Station> {
  const cache = useRef(new Map<number, Station>());
  const requested = useRef(new Set<number>());
  const [, refresh] = useState(0);
  const [failures, setFailures] = useState(0);
  const edition = useCatalogAge((s) => s.edition);
  const seen = useRef(edition);
  // The same numbers now stand for other stations.
  if (seen.current !== edition) {
    seen.current = edition;
    cache.current = new Map();
    requested.current = new Set();
  }

  useEffect(() => {
    const missing = [...rows.slice(first, last)].filter((row) => !requested.current.has(row));
    if (!missing.length) return;
    for (const row of missing) requested.current.add(row);
    let retry: ReturnType<typeof setTimeout> | undefined;
    catalog.hydrate(missing).then(
      (stations) => {
        if (seen.current !== edition) return;
        stations.forEach((station, i) => {
          cache.current.set(missing[i] as number, station);
        });
        refresh((n) => n + 1);
      },
      () => {
        for (const row of missing) requested.current.delete(row);
        retry = setTimeout(() => setFailures((n) => n + 1), Math.min(30_000, 2000 * 2 ** failures));
      },
    );
    return () => clearTimeout(retry);
  }, [rows, first, last, edition, failures]);

  return cache.current;
}

function Lines<T extends Element | Window>({
  rows,
  columns,
  virtualizer,
  offset = 0,
  hideOrigin,
}: {
  rows: Int32Array;
  columns: number;
  virtualizer: Virtualizer<T, Element>;
  offset?: number;
  hideOrigin?: boolean;
}) {
  const lines = virtualizer.getVirtualItems();
  const first = (lines[0]?.index ?? 0) * columns;
  const last = ((lines.at(-1)?.index ?? 0) + 1) * columns;
  const stations = useVisibleStations(rows, first, last);
  return (
    <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
      {lines.map((line) => (
        <div
          key={line.key}
          className="absolute inset-x-0 top-0 grid gap-x-4"
          style={{
            transform: `translateY(${line.start - offset}px)`,
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          }}
        >
          {[...rows.slice(line.index * columns, (line.index + 1) * columns)].map((row, i) => {
            const station = stations.get(row);
            const at = line.index * columns + i;
            return station ? (
              <StationRow
                key={row}
                station={station}
                hideOrigin={hideOrigin}
                onPlay={() => void playFromRows(rows, at, station)}
              />
            ) : (
              <StationRowSkeleton key={row} />
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Results that scroll with the page, in as many columns as fit. */
export function StationList({ rows }: { rows: Int32Array }) {
  const ref = useRef<HTMLDivElement>(null);
  const [{ columns, top }, setBox] = useState({ columns: 1, top: 0 });

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () =>
      setBox({
        columns: Math.max(1, Math.floor(element.clientWidth / MIN_COLUMN)),
        top: element.getBoundingClientRect().top + scrollY,
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

  const virtualizer = useWindowVirtualizer({
    count: Math.ceil(rows.length / columns),
    estimateSize: () => ROW_HEIGHT,
    overscan: 6,
    scrollMargin: top,
  });
  return (
    <div ref={ref}>
      <Lines rows={rows} columns={columns} virtualizer={virtualizer} offset={top} />
    </div>
  );
}

/** Same list inside a scrolling panel. */
export function PanelStationList({
  rows,
  scroller,
}: {
  rows: Int32Array;
  scroller: RefObject<HTMLElement | null>;
}) {
  const options = useMemo(
    () => ({
      count: rows.length,
      getScrollElement: () => scroller.current,
      estimateSize: () => ROW_HEIGHT,
      overscan: 5,
    }),
    [rows, scroller],
  );
  const virtualizer = useVirtualizer(options);
  return <Lines rows={rows} columns={1} virtualizer={virtualizer} hideOrigin />;
}
