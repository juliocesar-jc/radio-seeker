import { Link } from '@tanstack/react-router';
import { GENRES, type GenreId } from '@/catalog/genres';
import { useI18n } from '@/i18n';
import { hash, seeded } from '@/lib/hash';

const POINTS = 26;

/** Each genre has a waveform of its own: smooth for calm ones, jagged for loud ones. */
const ROUGHNESS: Partial<Record<GenreId, number>> = {
  metal: 1,
  rock: 0.85,
  electronic: 0.75,
  hiphop: 0.65,
  sports: 0.7,
  latin: 0.6,
  brazilian: 0.55,
  pop: 0.5,
  chill: 0.05,
  classical: 0.18,
  faith: 0.15,
  jazz: 0.35,
};

function waveform(id: GenreId, offset: number): string {
  const random = seeded(hash(id) + offset);
  const roughness = ROUGHNESS[id] ?? 0.4;
  const phase = random() * 6;
  const points = Array.from({ length: POINTS }, (_, i) => {
    const smooth = Math.sin(i * 0.42 + phase + offset) * 14;
    const rough = (random() - 0.5) * 44 * roughness;
    return `${((i / (POINTS - 1)) * 200).toFixed(1)} ${(66 + offset * 9 + smooth * (1 - roughness * 0.5) + rough).toFixed(1)}`;
  });
  return `M${points.join('L')}`;
}

export function GenreTile({ id, count }: { id: GenreId; count: number }) {
  const i18n = useI18n();
  const hue = GENRES.find((g) => g.id === id)?.hue ?? 0;
  return (
    <Link
      to="/search"
      search={{ genre: [id] }}
      className="group relative flex h-28 flex-col justify-between overflow-hidden rounded-[22px] p-4 text-white transition-transform duration-300 ease-out-soft hover:-translate-y-1 active:scale-[0.98] sm:h-32"
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 62% 40%), hsl(${(hue + 32) % 360} 60% 23%))`,
      }}
    >
      <svg
        viewBox="0 0 200 110"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full mask-l-from-30% mask-l-to-95% transition-transform duration-700 ease-out-soft group-hover:-translate-x-2 group-hover:scale-105"
        aria-hidden="true"
      >
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d={waveform(id, i)}
            fill="none"
            stroke={`hsl(${(hue + 40) % 360} 95% 82%)`}
            strokeWidth={2.6 - i * 0.7}
            strokeLinejoin="round"
            opacity={0.55 - i * 0.16}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <span className="wide relative text-lg leading-tight text-balance">
        {i18n.t(`genre.${id}`)}
      </span>
      <span className="narrow relative text-sm text-white/85">{i18n.count('stations', count)}</span>
    </Link>
  );
}
