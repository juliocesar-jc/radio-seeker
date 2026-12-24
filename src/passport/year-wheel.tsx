import { useI18n } from '@/i18n';

const CENTRE = 100;
const INNER = 48;
const REACH = 44;

const at = (turn: number, r: number) => {
  const angle = turn * Math.PI * 2 - Math.PI / 2;
  return `${(CENTRE + Math.cos(angle) * r).toFixed(1)} ${(CENTRE + Math.sin(angle) * r).toFixed(1)}`;
};

/** A day seen as a clock with 24 hours: the longer the ray, the more was heard at that hour. */
export function YearWheel({ hours, children }: { hours: number[]; children: React.ReactNode }) {
  const { t, shortHour } = useI18n();
  const most = Math.max(...hours, 1);
  const top = hours.indexOf(Math.max(...hours));
  return (
    <div className="relative mx-auto aspect-square w-full max-w-sm">
      <svg
        viewBox="0 0 200 200"
        role="img"
        aria-label={t('passport.peak', { hour: shortHour(top) })}
      >
        {hours.map((n, h) => {
          const [from, to] = [(h + 0.12) / 24, (h + 0.88) / 24];
          const r = INNER + 3 + (n / most) * REACH;
          return (
            <path
              // biome-ignore lint/suspicious/noArrayIndexKey: an hour is its place in the day.
              key={h}
              d={`M${at(from, INNER)}L${at(from, r)}A${r} ${r} 0 0 1 ${at(to, r)}L${at(to, INNER)}A${INNER} ${INNER} 0 0 0 ${at(from, INNER)}Z`}
              className={h === top && n > 0 ? 'wheel-top' : 'wheel-hour'}
              style={{ animationDelay: `${h * 18}ms` }}
            />
          );
        })}
        {[0, 6, 12, 18].map((h) => {
          const [x, y] = at(h / 24, 38).split(' ');
          return (
            <text key={h} x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="8">
              {shortHour(h)}
            </text>
          );
        })}
      </svg>
      <div className="absolute inset-[34%] grid place-content-center text-center">{children}</div>
    </div>
  );
}
