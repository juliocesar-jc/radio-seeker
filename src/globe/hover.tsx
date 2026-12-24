import { create } from 'zustand';
import type { Place } from '@/catalog/format';
import { useI18n } from '@/i18n';

export interface GlobeHover {
  place: Place;
  count: number;
  x: number;
  y: number;
}

/** Apart from the page, which has a dial and a panel to draw and must not follow the pointer. */
export const useHover = create<{ hover: GlobeHover | null }>(() => ({ hover: null }));

export const setHover = (hover: GlobeHover | null) => {
  if (hover !== useHover.getState().hover) useHover.setState({ hover });
};

export function HoverLabel() {
  const i18n = useI18n();
  const hover = useHover((s) => s.hover);
  if (!hover) return null;
  return (
    <div
      className="pointer-events-none absolute top-0 left-0 z-20"
      style={{ transform: `translate(${hover.x}px, ${hover.y - 64}px)` }}
    >
      <div className="glass -translate-x-1/2 rounded-2xl px-3.5 py-2 text-center whitespace-nowrap">
        <p className="text-[15px] leading-tight font-semibold">{i18n.place(hover.place)}</p>
        <p className="text-[13px] leading-tight text-muted">
          {i18n.count('stations', hover.count)}
        </p>
      </div>
    </div>
  );
}
