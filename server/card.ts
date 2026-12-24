import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { I18n } from '@/i18n';
import { hash, seeded } from '@/lib/hash';
import { outline } from '@/player/outline';
import { CARD, DIAL, MARK, rgb } from '@/seo/cards';
import { stylesOf, whereabouts } from '@/seo/station';
import { GeneratedArt, monogram, stationHue } from '@/ui/station-art';
import { asset } from './assets';
import type { SharedStation } from './catalog';
import type { Logo } from './logo';
import { breakLines, type Face, type Write } from './text';

export const ART = 344;
const ART_X = 96;
const ART_Y = 92;
const CORNER = 48;
const TEXT_X = 520;
const TEXT_ROOM = CARD.width - TEXT_X - 64;
const MIDDLE = ART_Y + ART / 2;
const GROUND = 500;

/** The drawing the app gives to a station, in colours the tool that makes the picture knows. */
function drawing(station: SharedStation): string {
  return renderToStaticMarkup(
    createElement(GeneratedArt, {
      station: { ...station, genres: station.genreMask },
      plain: true,
    }),
  )
    .replace(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g, (_, l, c, h) => rgb(+l, +c, +h))
    .replace('<svg ', `<svg x="${ART_X}" y="${ART_Y}" width="${ART}" height="${ART}" `);
}

/** The waves that leave the artwork in the player, caught in the middle of a beat. */
function waves(id: string, color: string): string {
  const random = seeded(hash(id));
  const phase = random() * 6;
  return [
    { reach: 62, alpha: 0.15 },
    { reach: 40, alpha: 0.28 },
    { reach: 18, alpha: 0.5 },
  ]
    .map(({ reach, alpha }, i) => {
      const points = outline(ART / 2, CORNER).map(({ x, y, nx, ny, angle }) => {
        const swell =
          0.62 +
          0.24 * Math.sin(angle * 3 + phase + i) +
          0.14 * Math.sin(angle * 5 - phase * 2 - i);
        const out = reach * swell;
        return `${(x + nx * out + ART_X + ART / 2).toFixed(1)} ${(y + ny * out + MIDDLE).toFixed(1)}`;
      });
      return `<path d="M${points.join('L')}Z" fill="${color}" opacity="${alpha}"/>`;
    })
    .join('');
}

/** The sound as the land it is in the player. */
function ridge(id: string, land: string, line: string): string {
  const random = seeded(hash(id) + 7);
  const count = 64;
  let d = `M0 ${GROUND + 40}`;
  let [px, py] = [0, GROUND + 40];
  for (let i = 0; i <= count; i++) {
    const at = Math.abs(i - count / 2) / (count / 2);
    const height = random() ** 2.2 * 78 * Math.cos((at * Math.PI) / 2) ** 0.6;
    const [x, y] = [(i / count) * CARD.width, GROUND + 28 - height];
    d += `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + y) / 2).toFixed(1)}`;
    [px, py] = [x, y];
  }
  d += `L${CARD.width} ${GROUND + 28}`;
  return `<path d="${d}V${CARD.height}H0Z" fill="${land}"/><path d="${d}" fill="none" stroke="${line}" stroke-width="2.5"/>`;
}

function flag(country: string, x: number, y: number, size: number): string {
  if (!/^[A-Z]{2}$/.test(country)) return '';
  try {
    const file = asset(`flags/${country.toLowerCase()}.svg`);
    const wide = (size * 4) / 3;
    return `<clipPath id="flag"><circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size / 2}"/></clipPath>
      <image clip-path="url(#flag)" x="${x - (wide - size) / 2}" y="${y}" width="${wide}" height="${size}" href="data:image/svg+xml;base64,${file.toString('base64')}"/>`;
  } catch {
    return '';
  }
}

const SIZES = [92, 80, 70, 60, 52, 45, 39];

/** As big as the name allows. One that never fits is cut at a word. */
function title(write: Write, name: string) {
  const face = (size: number): Face => ({ size, wght: 720, wdth: 125, tracking: -0.025 });
  for (const size of SIZES) {
    const lines = breakLines(write, name, face(size), TEXT_ROOM, size > 60 ? 2 : 3);
    if (lines) return { lines, size };
  }
  const size = 39;
  let short = name;
  while (short.length > 4) {
    // A whole word at a time, with the dash or comma before it; letters only when it is the last one.
    const shorter = short.replace(/[\s\p{P}]+[^\s\p{P}]+[\s\p{P}]*$/u, '');
    short = shorter.length > 4 && shorter !== short ? shorter : short.slice(0, -1);
    const lines = breakLines(write, `${short}…`, face(size), TEXT_ROOM, 3);
    if (lines) return { lines, size };
  }
  return { lines: [], size };
}

export function drawCard(i18n: I18n, station: SharedStation, logo: Logo | null, write: Write) {
  const hue = stationHue({ id: station.id, genres: station.genreMask });
  const ink = '#eef3f8';
  const accent = rgb(0.78, 0.13, hue);
  const clip = `<clipPath id="art"><rect x="${ART_X}" y="${ART_Y}" width="${ART}" height="${ART}" rx="${CORNER}"/></clipPath>`;

  const inset = logo?.badge ? ART * 0.24 : 0;
  const side = ART - inset * 2;
  const picture = logo
    ? `<clipPath id="logo"><rect x="${ART_X + inset}" y="${ART_Y + inset}" width="${side}" height="${side}" rx="${logo.badge ? side * 0.22 : CORNER}"/></clipPath>
       <image clip-path="url(#logo)" x="${ART_X + inset}" y="${ART_Y + inset}" width="${side}" height="${side}" href="${logo.src}"/>`
    : '';
  const letters = () => {
    const word = write(monogram(station.name), {
      size: 118,
      wght: 760,
      wdth: 125,
      tracking: -0.04,
    });
    return `<g fill="#fff">${word.at(ART_X + (ART - word.width) / 2, MIDDLE + 41)}</g>`;
  };

  const { lines, size } = title(write, station.name);
  const where = whereabouts(i18n, station);
  const styles = stylesOf(i18n, station.genres).replaceAll(', ', ' · ');
  const small: Face = { size: 32, wght: 520, wdth: 100 };
  const shrink = (text: string, face: Face) => {
    let shown = face;
    while (write(text, shown).width > TEXT_ROOM - 56 && shown.size > 18)
      shown = { ...shown, size: shown.size - 2 };
    return write(text, shown);
  };

  const step = size * 1.08;
  const height = lines.length * step + (where ? 62 : 0) + (styles ? 50 : 0);
  let y = MIDDLE - height / 2;
  const words: string[] = [];
  for (const line of lines) {
    words.push(`<g fill="${ink}">${line.at(TEXT_X, y + size * 0.86)}</g>`);
    y += step;
  }
  if (where) {
    const mark = flag(station.country, TEXT_X, y + 18, 38);
    words.push(
      mark,
      `<g fill="${ink}" opacity=".86">${shrink(where, small).at(TEXT_X + (mark ? 54 : 0), y + 48)}</g>`,
    );
    y += 62;
  }
  if (styles)
    words.push(
      `<g fill="${accent}">${shrink(styles, { ...small, size: 28, wght: 600 }).at(TEXT_X, y + 42)}</g>`,
    );

  const brand = write('Radio Seeker', { size: 27, wght: 680, wdth: 118 });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width}" height="${CARD.height}" viewBox="0 0 ${CARD.width} ${CARD.height}">
    ${clip}
    <rect width="${CARD.width}" height="${CARD.height}" fill="${rgb(0.19, 0.05, hue)}"/>
    ${ridge(station.id, rgb(0.27, 0.075, hue), rgb(0.74, 0.13, hue))}
    ${waves(station.id, rgb(0.74, 0.13, hue))}
    <g clip-path="url(#art)">${logo && !logo.badge ? '' : drawing(station)}</g>
    ${logo ? picture : letters()}
    ${words.join('')}
    <g transform="translate(${CARD.width - 64 - brand.width - 56} 36)"><g transform="scale(1.05)">${MARK}</g></g>
    <g fill="${ink}">${brand.at(CARD.width - 64 - brand.width, 67)}</g>
    ${DIAL}
  </svg>`;
}
