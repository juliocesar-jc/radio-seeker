import clsx from 'clsx';

/** A tuning band with its needle: the whole app in one glyph. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 40 40" className="size-9" aria-hidden="true">
        <circle cx="20" cy="20" r="19" fill="var(--text)" />
        <g stroke="var(--bg)" strokeWidth="2.6" strokeLinecap="round">
          <path d="M8.5 17v6M14.2 14v12M31.5 17v6" />
          <path d="M25.8 14v12" opacity=".95" />
        </g>
        <path d="M20 7v26" stroke="var(--needle)" strokeWidth="3.4" strokeLinecap="round" />
      </svg>
      <span
        className={clsx(
          'wide hidden text-[19px] leading-none',
          compact ? 'min-[1000px]:block' : 'sm:block',
        )}
      >
        Radio Seeker
      </span>
    </span>
  );
}
