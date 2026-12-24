import { EASE_IN_OUT_CSS, EASE_OUT_CSS, isCalm } from '@/lib/motion';

const FLIGHT_MS = 460;

/** The artwork of the pressed card falls into the dock, which is where the station now lives. */
export function throwArt(card: Element) {
  const art = card.querySelector<HTMLElement>('[data-art]');
  if (!art || isCalm()) return;
  const start = art.getBoundingClientRect();
  const copy = art.cloneNode(true) as HTMLElement;
  // The dock may be growing to make room for the station: aim once it has.
  setTimeout(() => {
    const target = document.querySelector<HTMLElement>('[data-now-art]');
    if (!target) return;
    const end = target.getBoundingClientRect();
    const across = document.createElement('div');
    across.setAttribute('aria-hidden', 'true');
    across.className = 'thrown';
    Object.assign(across.style, {
      left: `${start.left}px`,
      top: `${start.top}px`,
      width: `${start.width}px`,
      height: `${start.height}px`,
    });
    across.append(copy);
    document.body.append(across);

    const timing = { duration: FLIGHT_MS, fill: 'forwards' } as const;
    // Sideways at one pace and down at another: together they draw an arc.
    across.animate(
      { transform: ['none', `translateX(${end.left - start.left}px)`] },
      { ...timing, easing: EASE_OUT_CSS },
    );
    copy
      .animate(
        {
          transform: [
            'none',
            `translateY(${end.top - start.top}px) scale(${end.width / start.width})`,
          ],
        },
        { ...timing, easing: EASE_IN_OUT_CSS },
      )
      .finished.finally(() => across.remove());
    target.animate({ opacity: [0, 0, 1], offset: [0, 0.92, 1] }, FLIGHT_MS);
  }, 40);
}
