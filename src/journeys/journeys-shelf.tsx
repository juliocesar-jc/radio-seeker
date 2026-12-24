import { useNavigate } from '@tanstack/react-router';
import { useRef } from 'react';
import { useI18n } from '@/i18n';
import { ShelfArrows, ShelfHeader } from '@/station/shelf';
import { RouteArt } from './route-art';
import { ROUTES } from './routes';
import { useStartJourney } from './use-start-journey';

/** Travel posters. Each one takes the globe on a trip. */
export function JourneysShelf() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const start = useStartJourney();
  const row = useRef<HTMLUListElement>(null);
  return (
    <section>
      <ShelfHeader title={t('tour.title')} hint={t('tour.hint')}>
        <ShelfArrows row={row} />
      </ShelfHeader>
      <ul
        ref={row}
        className="no-scrollbar shelf-bleed flex snap-x gap-4 overflow-x-auto pt-1 pb-2 sm:gap-5"
      >
        {ROUTES.map((id) => (
          <li key={id} className="w-40 shrink-0 snap-start sm:w-46">
            <button
              type="button"
              className="route-poster group"
              onClick={() => void navigate({ to: '/', search: {} }).then(() => start(id))}
            >
              <RouteArt id={id} className="route-art size-full" />
              <span className="route-name">{t(`tour.${id}`)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
