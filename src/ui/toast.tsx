import {
  ArrowCounterClockwise,
  CheckCircle,
  type Icon,
  Info,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { useI18n } from '@/i18n';
import { SPRINGS } from '@/lib/motion';
import { Flag } from './flag';
import { tip } from './tooltip';

const KINDS = {
  done: CheckCircle,
  gone: ArrowCounterClockwise,
  info: Info,
  error: WarningCircle,
} satisfies Record<string, Icon>;

export interface ToastAction {
  label: string;
  onClick: () => void;
  /** Only the drawing, with the label as its tooltip: for what is rarely wanted. */
  icon?: Icon;
  /** Within reach somewhere else too: on a phone the words need the room. */
  spare?: boolean;
}

interface Look {
  kind?: keyof typeof KINDS;
  /** A country, in place of the icon. */
  flag?: string;
  /** What it is about: it comes out of the dock right above that. */
  about?: 'station' | 'library';
  /** Until it is answered, or taken away by whoever showed it. */
  stays?: boolean;
  /** Milliseconds on screen. */
  lasts?: number;
}

interface Toast extends Look {
  id: number;
  message: string;
  actions: ToastAction[];
}

const useToasts = create<{ toast: Toast | null }>(() => ({ toast: null }));
let nextId = 0;

/** One message at a time: the newest is the only one that matters here. */
export function showToast(message: string, actions: ToastAction[] = [], look: Look = {}): number {
  useToasts.setState({ toast: { id: ++nextId, message, actions, ...look } });
  return nextId;
}

/** With an id, only if that one is still there. */
export const hideToast = (id?: number) =>
  useToasts.setState(({ toast }) => (id === undefined || toast?.id === id ? { toast: null } : {}));

export const useToastUp = () => useToasts(({ toast }) => toast !== null);
export const useToastAbout = (what: Look['about']) =>
  useToasts(({ toast }) => toast !== null && toast.about === what);

export function Toaster() {
  const toast = useToasts((s) => s.toast);
  return (
    <div role="status" aria-live="polite">
      <AnimatePresence>{toast && <Note key={toast.id} toast={toast} />}</AnimatePresence>
    </div>
  );
}

/** A tab of the dock, a pill over it when it is too narrow, or a pill on top when it is covered. */
interface Place {
  how: 'tab' | 'over' | 'top';
  style: CSSProperties;
}

/** Round corners of the dock, and the curve that joins the tab to it. */
const CORNER = 44;
const GAP = 10;
/** Narrower than this, a sentence would become a column. */
const MIN_ROOM = 240;

const dockOf = () => document.querySelector<HTMLElement>('.dock-shell [data-console]');
const isCovered = () => document.querySelector('[role=dialog]') !== null;

function placeOf(width: number, about: Toast['about']): Place {
  const dock = dockOf()?.getBoundingClientRect();
  if (isCovered()) return { how: 'top', style: {} };
  if (!dock) {
    const onSide = document.querySelector('[data-console]') !== null;
    return { how: onSide ? 'over' : 'top', style: onSide ? { bottom: GAP } : {} };
  }
  // On the globe the dial stands on the dock, and its needle must stay in sight.
  const plate = document.querySelector('.dial-plate')?.getBoundingClientRect();
  const top = plate?.height && plate.top < dock.top ? plate.top : dock.top;
  const bottom = innerHeight - top;
  const room = dock.width - CORNER * 2;
  if (width > room && room < MIN_ROOM) return { how: 'over', style: { bottom: bottom + GAP } };

  const wide = Math.min(width, room);
  const under = (selector: string) =>
    dockOf()?.querySelector(selector)?.getBoundingClientRect() ?? null;
  const books = about === 'library' ? under('a[href="/library"]') : null;
  const art = about === 'station' && dock.width > 700 ? under('[data-now-art]') : null;
  const left = books
    ? books.left + books.width / 2 - wide / 2
    : art
      ? art.left
      : dock.left + (dock.width - wide) / 2;
  return {
    how: 'tab',
    style: {
      left: Math.max(dock.left + CORNER, Math.min(left, dock.right - CORNER - wide)),
      // Over the border of the dock, so both become one shape.
      bottom: bottom - 1,
      maxWidth: room,
    },
  };
}

const isSame = (a: Place, b: Place) =>
  a.how === b.how && JSON.stringify(a.style) === JSON.stringify(b.style);

/** As long as the dock may take to arrive: until then, what is measured is on the move. */
const SETTLES_MS = 1500;

/** Pulled this far, it is gone. */
const PULL_PX = 28;

function Note({ toast }: { toast: Toast }) {
  const { t } = useI18n();
  const { id, message, actions, about, stays, flag } = toast;
  const kind = toast.kind ?? 'info';
  const lasts = toast.lasts ?? (actions.length ? 7000 : 3500);
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>(() => ({
    how: isCovered() ? 'top' : 'tab',
    style: { visibility: 'hidden' },
  }));

  useLayoutEffect(() => {
    const natural = box.current?.offsetWidth ?? 0;
    let frame = 0;
    let until = 0;
    const follow = () => {
      const next = placeOf(natural, about);
      setPlace((now) => (isSame(now, next) ? now : next));
      if (performance.now() < until) frame = requestAnimationFrame(follow);
    };
    const measure = () => {
      cancelAnimationFrame(frame);
      until = performance.now() + SETTLES_MS;
      follow();
    };
    measure();
    // The dock grows when a station starts, and a dialog may open while this is up.
    const sizes = new ResizeObserver(measure);
    for (const element of [dockOf(), document.querySelector('.dial-plate')])
      if (element) sizes.observe(element);
    const dialogs = new MutationObserver(measure);
    dialogs.observe(document.body, { childList: true });
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      dialogs.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [about]);

  useEffect(() => {
    // An open player would take it for a touch outside, and close.
    const element = box.current;
    const keep = (event: Event) => event.stopPropagation();
    element?.addEventListener('pointerdown', keep);
    return () => element?.removeEventListener('pointerdown', keep);
  }, []);

  // Nobody is rushed: it waits under the pointer, and while something in it has the focus.
  const [held, setHeld] = useState(false);
  const left = useRef(lasts);
  useEffect(() => {
    if (stays || held) return;
    const start = Date.now();
    const timer = setTimeout(() => hideToast(id), left.current);
    return () => {
      clearTimeout(timer);
      // Never right after the pointer leaves.
      left.current = Math.max(1200, left.current - (Date.now() - start));
    };
  }, [id, stays, held]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // In a dialog, Escape closes the dialog.
      if (event.key !== 'Escape' || event.defaultPrevented || isCovered()) return;
      event.preventDefault();
      hideToast(id);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [id]);

  const KindIcon = KINDS[kind];
  const away = place.how === 'top' ? '-110%' : '105%';
  return (
    <div ref={box} className="note-box" data-how={place.how} style={place.style}>
      <motion.div
        // The dock is dark in both themes, and this is a piece of it.
        data-console
        className="note"
        initial={{ y: away, opacity: place.how === 'tab' ? 1 : 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: away, opacity: place.how === 'tab' ? 1 : 0 }}
        transition={SPRINGS.move}
        drag
        dragConstraints={{ top: 0, bottom: 0, left: 0, right: 0 }}
        dragElastic={0.7}
        onDragEnd={(_, { offset, velocity }) => {
          const far = Math.max(Math.abs(offset.x), Math.abs(offset.y));
          const fast = Math.max(Math.abs(velocity.x), Math.abs(velocity.y));
          if (far > PULL_PX || fast > 500) hideToast(id);
        }}
        // Not by coming out under a pointer that was already resting there.
        onPointerMove={({ movementX, movementY }) => {
          if (movementX || movementY) setHeld(true);
        }}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        {!stays && actions.length > 0 && (
          <span
            aria-hidden="true"
            className="note-time"
            style={{
              animationDuration: `${lasts}ms`,
              animationPlayState: held ? 'paused' : undefined,
            }}
          />
        )}
        {flag ? (
          <Flag code={flag} className="note-flag size-5.5!" />
        ) : (
          <KindIcon
            weight={kind === 'gone' ? 'bold' : 'fill'}
            className={clsx(
              'shrink-0 text-xl',
              // The button beside it says the same.
              kind === 'gone' && 'max-sm:hidden',
              kind === 'error' ? 'text-needle' : kind === 'done' ? 'text-live' : 'text-muted',
            )}
          />
        )}
        <p className="min-w-0 flex-1 py-2 leading-tight text-pretty">{message}</p>
        <span className="flex shrink-0 items-center">
          {actions.map(({ label, onClick, icon: ActionIcon, spare }) => (
            <button
              key={label}
              type="button"
              aria-label={ActionIcon && label}
              {...tip(ActionIcon && label)}
              data-spare={spare || undefined}
              className={ActionIcon ? 'note-icon' : 'note-action'}
              onClick={() => {
                hideToast(id);
                onClick();
              }}
            >
              {ActionIcon ? <ActionIcon weight="bold" /> : label}
            </button>
          ))}
          <button
            type="button"
            aria-label={t('common.dismiss')}
            className="note-icon"
            onClick={() => hideToast(id)}
          >
            <X weight="bold" />
          </button>
        </span>
      </motion.div>
    </div>
  );
}
