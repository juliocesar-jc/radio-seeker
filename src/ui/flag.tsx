import clsx from 'clsx';

// Emoji flags do not exist on Windows, so flags are real images, loaded one by one on demand.
const files = import.meta.glob<string>('/node_modules/flag-icons/flags/1x1/*.svg', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});

export function Flag({ code, className }: { code: string; className?: string }) {
  const src = files[`/node_modules/flag-icons/flags/1x1/${code.toLowerCase()}.svg`];
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={clsx(
        'inline-block size-4 shrink-0 rounded-full object-cover ring-1 ring-line-strong',
        className,
      )}
    />
  );
}
