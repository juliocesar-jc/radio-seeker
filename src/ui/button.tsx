import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';
import { tip } from './tooltip';

type ButtonProps = ComponentProps<'button'>;

/** Round, icon-only. `label` is both the accessible name and the tooltip. */
export function IconButton({
  label,
  className,
  size = 'md',
  shortcut,
  children,
  ...props
}: ButtonProps & { label: string; size?: 'sm' | 'md' | 'lg'; shortcut?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...tip(label, { shortcut })}
      className={clsx(
        'inline-grid shrink-0 place-items-center rounded-full text-muted transition-[color,background-color,transform] duration-200 hover:bg-line hover:text-text active:scale-96 disabled:pointer-events-none disabled:opacity-35',
        size === 'sm' && 'size-10 text-lg pointer-coarse:size-11',
        size === 'md' && 'size-11 text-xl',
        size === 'lg' && 'size-13 text-2xl',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export const buttonStyles = (kind: 'solid' | 'soft' = 'soft') =>
  clsx(
    'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap transition-[background-color,transform,border-color] duration-200 active:scale-96',
    kind === 'solid'
      ? 'bg-glow text-on-glow hover:brightness-110'
      : 'border border-line-strong hover:bg-line',
  );

export function Button({ kind, className, ...props }: ButtonProps & { kind?: 'solid' | 'soft' }) {
  return <button type="button" className={clsx(buttonStyles(kind), className)} {...props} />;
}

export function Chip({
  active = false,
  className,
  children,
  ...props
}: ButtonProps & { active?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={clsx(
        'inline-flex h-10 shrink-0 items-center gap-1.5 pointer-coarse:h-11 pointer-coarse:px-4 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-[background-color,color,border-color,transform] duration-200 active:scale-96',
        active
          ? 'border-transparent bg-text text-bg'
          : 'border-line bg-surface/60 text-muted hover:border-line-strong hover:text-text',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
