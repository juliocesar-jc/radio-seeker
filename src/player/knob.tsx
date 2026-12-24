import { type CSSProperties, useRef } from 'react';
import { feel } from '@/lib/haptics';
import { MAX_TONE } from './sound';

const SWEEP = 135;
/** Dragged this far, a knob goes from one end to the other. */
const TRAVEL = 180;

/** Turns with a drag, the wheel or the arrow keys. Two quick taps put it back in the middle. */
export function Knob({
  label,
  value,
  text,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  text: string;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const from = useRef<{ x: number; y: number; value: number } | null>(null);
  const change = (next: number) => {
    const to = Math.max(-MAX_TONE, Math.min(MAX_TONE, Math.round(next)));
    if (to === value) return;
    feel(to === 0 ? 'edge' : 'tick');
    onChange(to);
  };
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={-MAX_TONE}
        aria-valuemax={MAX_TONE}
        aria-valuenow={value}
        aria-valuetext={text}
        aria-disabled={disabled || undefined}
        className="knob"
        style={{ '--turn': `${(value / MAX_TONE) * SWEEP}deg` } as CSSProperties}
        onPointerDown={(event) => {
          if (disabled) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          from.current = { x: event.clientX, y: event.clientY, value };
        }}
        onPointerMove={(event) => {
          if (!from.current) return;
          const moved = event.clientX - from.current.x - (event.clientY - from.current.y);
          change(from.current.value + (moved / TRAVEL) * MAX_TONE * 2);
        }}
        onPointerUp={() => {
          from.current = null;
        }}
        onPointerCancel={() => {
          from.current = null;
        }}
        onDoubleClick={() => !disabled && change(0)}
        onKeyDown={(event) => {
          const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
          const end = { Home: -MAX_TONE, End: MAX_TONE }[event.key];
          if (disabled || (!step && end === undefined)) return;
          event.preventDefault();
          event.stopPropagation();
          change(end ?? value + (step ?? 0));
        }}
      >
        <svg viewBox="0 0 100 100" aria-hidden="true" className="knob-marks">
          {Array.from({ length: 11 }, (_, i) => {
            const at = i * 2 - MAX_TONE;
            const lit = value !== 0 && at !== 0 && Math.sign(at) === Math.sign(value);
            return (
              <line
                key={at}
                x1="50"
                x2="50"
                y1={at === 0 ? 1 : 3}
                y2="9"
                className={
                  at === 0 || (lit && Math.abs(at) <= Math.abs(value)) ? 'knob-lit' : 'knob-mark'
                }
                transform={`rotate(${(at / MAX_TONE) * SWEEP} 50 50)`}
              />
            );
          })}
        </svg>
        <span className="knob-cap">
          <i className="knob-line" />
        </span>
      </div>
      <span className="text-sm font-semibold">{label}</span>
      <span className="narrow -mt-1.5 text-sm text-muted">{text}</span>
    </div>
  );
}
