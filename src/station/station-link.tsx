import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { Station } from '@/catalog/format';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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
      title={station.name}
      viewTransition={!calm()}
      className={className}
      tabIndex={tabIndex}
      onClick={(event) => {
        const art = event.currentTarget
          .closest('article')
          ?.querySelector<HTMLElement>('[data-art]');
        if (!art || calm()) return;
        art.style.setProperty('view-transition-name', 'station-art');
        // The name must be unique: free it in case the visit does not happen.
        setTimeout(() => art.style.removeProperty('view-transition-name'), 1200);
      }}
    >
      {children}
    </Link>
  );
}
