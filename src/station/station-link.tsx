import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { Station } from '@/catalog/format';
import { tip } from '@/ui/tooltip';
import { takeOff } from './flight';

/** Goes to the page of a station, taking the artwork of the card or row along. */
export function StationLink({
  station,
  className,
  tabIndex,
  children,
}: {
  station: Station;
  className?: string;
  tabIndex?: number;
  children: ReactNode;
}) {
  return (
    <Link
      to="/station/$id"
      params={{ id: station.id }}
      {...tip(station.name, { onlyIfCut: true })}
      className={className}
      tabIndex={tabIndex}
      onClick={(event) => {
        // Another tab or window: nothing flies there.
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        takeOff(station, event.currentTarget.closest('article'));
      }}
    >
      {children}
    </Link>
  );
}
