import type { GenreId } from '@/catalog/genres';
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

export function waveform(id: GenreId, offset: number): string {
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
