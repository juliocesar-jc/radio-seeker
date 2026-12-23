import clsx from 'clsx';

/** A name that comes in torn while the station is being tuned and locks into place with the sound. */
export function TuningText({
  children,
  tuning,
  className,
}: {
  children: string;
  tuning: boolean;
  className?: string;
}) {
  return (
    <span className={clsx('tuning', className)} data-tuning={tuning || undefined}>
      {children}
      {tuning && (
        <>
          <span aria-hidden="true">{children}</span>
          <span aria-hidden="true">{children}</span>
        </>
      )}
    </span>
  );
}
