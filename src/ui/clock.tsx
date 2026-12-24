/** "9:26 PM" as wide as "21:26", or nearly: the half of the day is written small. */
export function Clock({ children }: { children: string }) {
  const [, hour, half] = /^([\d:.]+)\s*(\D+)$/u.exec(children) ?? [];
  if (!hour) return children;
  return (
    <>
      {hour}
      <span className="ml-[0.12em] text-[0.38em]">{half}</span>
    </>
  );
}
