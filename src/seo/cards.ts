import { GENRES, type GenreId } from '@/catalog/genres';
import { waveform } from '@/discover/waveform';
import { perceptualHue } from '@/lib/hue';

export const CARD = { width: 1200, height: 630 } as const;

/** sRGB of an OKLCH colour: the tool that draws the cards does not know the notation. */
export function rgb(l: number, c: number, h: number): string {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channel = (v: number) =>
    Math.round(
      255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)),
    );
  return `rgb(${channel(4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z)},${channel(
    -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
  )},${channel(-0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z)})`;
}

export const MARK = `<circle cx="20" cy="20" r="19" fill="#eef3f8"/>
  <path d="M8.5 17v6M14.2 14v12M25.8 14v12M31.5 17v6" stroke="#080c14" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M20 7v26" stroke="#ff5c3f" stroke-width="3.4" stroke-linecap="round"/>`;
const LOGO = `<g transform="translate(96 215) scale(5)">${MARK}</g>`;

/** The band of a dial along the bottom, with its needle. */
export const DIAL = `<g stroke="#eef3f8" stroke-width="3">${Array.from({ length: 61 }, (_, i) => {
  const long = i % 5 === 0;
  return `<path d="M${i * 20} 630v${long ? -46 : -26}" opacity="${long ? 0.9 : 0.5}"/>`;
}).join('')}</g><path d="M860 630v-96" stroke="#ff5c3f" stroke-width="7"/>`;

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${CARD.width}" height="${CARD.height}" viewBox="0 0 1200 630">${body}</svg>`;

/** Laid over the flag: night on the side of the logo. */
export const countryOverlay = () =>
  svg(`<defs><linearGradient id="n"><stop offset=".12" stop-color="#080c14"/><stop offset=".72" stop-color="#080c14" stop-opacity="0"/></linearGradient>
  <linearGradient id="g" x2="0" y2="1"><stop offset=".6" stop-color="#080c14" stop-opacity="0"/><stop offset="1" stop-color="#080c14" stop-opacity=".9"/></linearGradient></defs>
  <rect width="1200" height="630" fill="url(#n)"/><rect width="1200" height="630" fill="url(#g)"/>${LOGO}${DIAL}`);

export function genreCard(id: GenreId): string {
  const hue = perceptualHue(GENRES.find((g) => g.id === id)?.hue ?? 0);
  const waves = [0, 1, 2]
    .map(
      (i) =>
        `<path d="${waveform(id, i)}" transform="translate(0 -40) scale(6 5.6)" fill="none" stroke="${rgb(0.86, 0.11, hue)}" stroke-width="${1.7 - i * 0.4}" stroke-linejoin="round" opacity="${0.7 - i * 0.18}"/>`,
    )
    .join('');
  return svg(
    `<rect width="1200" height="630" fill="${rgb(0.47, 0.13, hue)}"/>${waves}${LOGO}${DIAL}`,
  );
}

export const genreIds = () => GENRES.map((g) => g.id);
