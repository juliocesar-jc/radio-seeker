import clsx from 'clsx';
import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

/** Two pictures of the same screen, split by the needle of the tuning dial. */
export function NeedleCompare({
  before,
  after,
  labels,
  sliderLabel,
  portrait = false,
}: {
  before: { src: string; alt: string };
  after: { src: string; alt: string };
  labels: [before: string, after: string];
  sliderLabel: string;
  portrait?: boolean;
}) {
  const [split, setSplit] = useState(50);
  const touched = useRef(false);
  const calm = useReducedMotion();

  // One sweep on arrival shows that the needle moves. The first touch takes over.
  useEffect(() => {
    if (calm) return;
    const sweep = animate(96, 42, {
      duration: 1.8,
      delay: 0.3,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (value) => {
        if (touched.current) sweep.stop();
        else setSplit(value);
      },
    });
    return () => sweep.stop();
  }, [calm]);

  return (
    <div
      className={clsx(
        'relative mx-auto overflow-hidden rounded-[28px] border border-line-strong bg-surface shadow-float select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-glow',
        portrait ? 'aspect-[390/844] w-full max-w-[390px]' : 'aspect-[16/10] w-full',
      )}
    >
      <img src={after.src} alt={after.alt} className="absolute inset-0 size-full" />
      <img
        src={before.src}
        alt={before.alt}
        className="absolute inset-0 size-full"
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
      />
      <span
        className="narrow absolute bottom-4 left-4 rounded-full bg-black/70 px-3.5 py-1 text-xl text-white transition-opacity"
        style={{ opacity: split > 14 ? 1 : 0 }}
      >
        {labels[0]}
      </span>
      <span
        className="narrow absolute right-4 bottom-4 rounded-full bg-[#ffb65c] px-3.5 py-1 text-xl text-[#221200] transition-opacity"
        style={{ opacity: split < 86 ? 1 : 0 }}
      >
        {labels[1]}
      </span>
      <div
        className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-[#ff5c3f] shadow-[0_0_28px_6px_rgb(255_92_63/.55)]"
        style={{ left: `${split}%` }}
      >
        <span className="absolute top-1/2 left-1/2 flex h-14 w-9 -translate-1/2 items-center justify-center gap-[5px] rounded-full bg-[#ff5c3f] shadow-lg">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-5 w-0.5 rounded-full bg-white/85" />
          ))}
        </span>
      </div>
      {/* A native range gives dragging, touch and keyboard for free. */}
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(split)}
        aria-label={sliderLabel}
        aria-valuetext={`${Math.round(split)}%`}
        onPointerDown={() => {
          touched.current = true;
        }}
        onChange={(event) => {
          touched.current = true;
          setSplit(event.target.valueAsNumber);
        }}
        className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
      />
    </div>
  );
}
