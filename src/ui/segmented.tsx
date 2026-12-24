import clsx from 'clsx';
import { motion } from 'motion/react';
import { type MouseEvent, type ReactNode, useId } from 'react';
import { SPRINGS } from '@/lib/motion';

interface Option<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T, event: MouseEvent<HTMLElement>) => void;
}) {
  const id = useId();
  return (
    <fieldset className="flex rounded-full border border-line bg-bg/50 p-1">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={(event) => onChange(option.value, event)}
            className={clsx(
              'relative flex h-10 flex-1 pointer-coarse:h-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors',
              active ? 'text-text' : 'text-muted hover:text-text',
            )}
          >
            {active && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-full bg-raised ring-1 ring-line-strong"
                transition={SPRINGS.press}
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">
              {option.icon}
              {option.label}
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}
