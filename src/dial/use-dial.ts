import { animate, type MotionValue, useMotionValue, useMotionValueEvent } from 'motion/react';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { feel } from '@/lib/haptics';
import { SPRINGS } from '@/lib/motion';
import { audio } from '@/player/store';
import { useSettings } from '@/settings/store';

interface DialOptions {
  count: number;
  /** Position the dial rests on. Changing it from outside turns the dial. */
  index: number;
  step: number;
  onTune: (index: number) => void;
  /** Fires while turning, each time another station passes under the needle. */
  onPass?: (index: number) => void;
}

const TAP_PX = 6;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Physics of a tuning knob: drag, throw, snap, and static between stations. */
export function useDial({ count, index, step, onTune, onPass }: DialOptions): {
  ref: RefObject<HTMLDivElement | null>;
  x: MotionValue<number>;
  passing: number;
} {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(-index * step);
  const [passing, setPassing] = useState(index);
  const handling = useRef(false);
  const latest = useRef({ count, index, onTune, onPass });
  latest.current = { count, index, onTune, onPass };

  const nearest = useCallback(
    (value: number) => clamp(Math.round(-value / step), 0, Math.max(0, latest.current.count - 1)),
    [step],
  );

  useMotionValueEvent(x, 'change', (value) => {
    const now = nearest(value);
    if (now !== passing) {
      setPassing(now);
      if (handling.current) {
        feel(now === 0 || now === latest.current.count - 1 ? 'notch' : 'tick');
        latest.current.onPass?.(now);
      }
    }
    if (handling.current && useSettings.getState().tuningNoise) {
      const offCentre = Math.abs(-value / step - Math.round(-value / step));
      audio().setNoise(0.25 + offCentre * 1.5);
    }
  });

  const settle = useCallback(
    (target: number, velocity = 0) => {
      const animation = animate(x, -target * step, {
        ...SPRINGS.follow,
        velocity,
      });
      animation.then(() => {
        if (!handling.current) return;
        handling.current = false;
        audio().setNoise(0);
        if (target !== latest.current.index) latest.current.onTune(target);
      });
      return animation;
    },
    [step, x],
  );

  // Follow changes that come from elsewhere, unless a hand is on the dial.
  useEffect(() => {
    if (handling.current) return;
    const animation = animate(x, -index * step, SPRINGS.follow);
    setPassing(index);
    return () => animation.stop();
  }, [index, step, x]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let running: ReturnType<typeof settle> | undefined;
    let drag: { startX: number; from: number; lastX: number; lastT: number; v: number } | null =
      null;
    let wheelIdle: ReturnType<typeof setTimeout>;

    const limit = (value: number) => {
      const min = -(latest.current.count - 1) * step;
      // Past the last station the band resists, as if at the end of its thread.
      if (value > 0) return value * 0.3;
      if (value < min) return min + (value - min) * 0.3;
      return value;
    };

    const down = (event: PointerEvent) => {
      if (event.button !== 0 || latest.current.count === 0) return;
      running?.stop();
      element.setPointerCapture(event.pointerId);
      drag = {
        startX: event.clientX,
        from: x.get(),
        lastX: event.clientX,
        lastT: event.timeStamp,
        v: 0,
      };
    };
    const move = (event: PointerEvent) => {
      if (!drag) return;
      const total = event.clientX - drag.startX;
      if (!handling.current && Math.abs(total) < TAP_PX) return;
      handling.current = true;
      const dt = event.timeStamp - drag.lastT;
      if (dt > 0) drag.v = 0.7 * drag.v + 0.3 * (((event.clientX - drag.lastX) / dt) * 1000);
      drag.lastX = event.clientX;
      drag.lastT = event.timeStamp;
      x.set(limit(drag.from + total));
    };
    const up = (event: PointerEvent) => {
      if (!drag) return;
      // Holding still before letting go means "here", not "throw it".
      const v = event.timeStamp - drag.lastT > 60 ? 0 : drag.v;
      const tapped = !handling.current;
      drag = null;
      if (tapped) {
        const box = element.getBoundingClientRect();
        const fromCentre = event.clientX - (box.left + box.width / 2);
        const target = clamp(
          Math.round((fromCentre - x.get()) / step),
          0,
          latest.current.count - 1,
        );
        handling.current = true;
        running = settle(target);
        return;
      }
      running = settle(nearest(x.get() + v * 0.22), v);
    };
    const wheel = (event: WheelEvent) => {
      if (latest.current.count === 0) return;
      event.preventDefault();
      running?.stop();
      handling.current = true;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      x.set(limit(x.get() - delta * 0.8));
      clearTimeout(wheelIdle);
      wheelIdle = setTimeout(() => {
        running = settle(nearest(x.get()));
      }, 160);
    };

    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
      element.removeEventListener('wheel', wheel);
      clearTimeout(wheelIdle);
      if (handling.current) {
        handling.current = false;
        audio().setNoise(0);
      }
    };
  }, [nearest, settle, step, x]);

  return { ref, x, passing };
}
