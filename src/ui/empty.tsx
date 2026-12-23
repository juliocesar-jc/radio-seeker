import type { ReactNode } from 'react';

export function Empty({
  icon,
  title,
  hint,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-[clamp(1.5rem,8dvh,5rem)] text-center">
      <span className="mb-2 text-5xl text-tuned">{icon}</span>
      <h2 className="wide text-2xl text-balance">{title}</h2>
      {hint && <p className="text-pretty text-muted">{hint}</p>}
      {children && <div className="mt-4 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
