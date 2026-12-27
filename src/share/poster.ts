import type { Station } from '@/catalog/format';
import { hash, seeded } from '@/lib/hash';
import { elevation, isDaylight, SKY, starlight, wrapHour } from '@/lib/sky';
import { monogram, stationHue } from '@/ui/station-art';
import { wrap } from './wrap';

export const FORMATS = {
  story: { width: 1080, height: 1920 },
  wide: { width: 1200, height: 630 },
} as const;
export type Format = keyof typeof FORMATS;

const FAMILY = '"Archivo Variable", system-ui, sans-serif';
const wide = (size: number) => `680 expanded ${size}px ${FAMILY}`;
const narrow = (size: number) => `560 condensed ${size}px ${FAMILY}`;
const plain = (size: number, weight = 560) => `${weight} ${size}px ${FAMILY}`;

export interface PosterData {
  station: Station;
  art: PosterArt;
  /** Hour of the day at the station, 0 to 24. Without a known place it is night. */
  hour: number;
  time: string;
  place: string;
  /** Loudness from bass to treble, 0 to 1; null when the station does not share its sound. */
  sound: number[] | null;
  qr: boolean[][];
  host: string;
}

export interface PosterArt {
  background: CanvasImageSource | null;
  logo: HTMLImageElement | null;
}

const loadImage = (src: string, anonymous: boolean, patience = 4000) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    if (anonymous) image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    const timer = setTimeout(() => resolve(null), patience);
    image.onload = () => {
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    image.src = src;
  });

/**
 * Many servers let a logo be shown but not copied into a picture. The site's own copy, the one in the
 * preview of the link, takes its place; without it, the drawing of the station stands in.
 */
const loadLogo = async ({ id, logo }: Station) =>
  (await loadImage(logo, true)) ??
  (await loadImage(`/og/logo/${encodeURIComponent(id)}.jpg`, false, 7000));

export async function posterArt(station: Station, drawing: SVGElement | null): Promise<PosterArt> {
  const [logo, background] = await Promise.all([
    station.logo ? loadLogo(station) : null,
    drawing ? loadImage(svgUrl(drawing), false) : null,
  ]);
  const usable = logo && Math.min(logo.naturalWidth, logo.naturalHeight) >= 56;
  return { logo: usable ? logo : null, background };
}

function svgUrl(drawing: SVGElement): string {
  const copy = drawing.cloneNode(true) as SVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', '640');
  copy.setAttribute('height', '640');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
}

export const loadPosterFonts = () =>
  Promise.all([wide(80), narrow(80), plain(40)].map((font) => document.fonts.load(font, 'Aá0')));

/** The station, the sky over it and the sound at the moment of sharing. */
export function drawPoster(ctx: CanvasRenderingContext2D, format: Format, data: PosterData) {
  const { width, height } = FORMATS[format];
  const story = format === 'story';
  const { station, hour, sound } = data;
  const hue = stationHue(station);
  const land = `oklch(0.22 0.06 ${hue})`;
  const ridge = `oklch(0.76 0.13 ${hue})`;
  const margin = story ? 84 : 60;
  const ground = story ? 1210 : 376;

  // Sky
  const [zenith, horizon] = SKY[wrapHour(Math.floor(hour))] ?? ['#050818', '#141d46'];
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0.3, zenith);
  sky.addColorStop(1, horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const random = seeded(hash(station.id));
  ctx.fillStyle = '#fff';
  const night = starlight(hour);
  if (night > 0) {
    for (let i = 0; i < (story ? 150 : 90); i++) {
      ctx.globalAlpha = night * (0.25 + random() * 0.65);
      const [x, y, r] = [random() * width, random() * ground * 0.85, 0.8 + random() * 2];
      // No stars among the words.
      if (x < width * (story ? 0.66 : 0.5) && y < (story ? 440 : 240)) continue;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun or moon, on the side the text leaves free
  const sunX = width * (story ? 0.8 : 0.57);
  const sunY = ground * (0.62 - elevation(hour) * (story ? 0.4 : 0.34));
  const radius = story ? 74 : 44;
  const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, radius * 7);
  halo.addColorStop(0, isDaylight(hour) ? 'rgb(255 236 190 / .55)' : 'rgb(190 208 255 / .22)');
  halo.addColorStop(1, 'rgb(255 255 255 / 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, ground);
  ctx.fillStyle = isDaylight(hour) ? '#fff3cf' : '#e6ecff';
  ctx.beginPath();
  ctx.arc(sunX, sunY, radius, 0, Math.PI * 2);
  ctx.fill();

  // The sound, as the land it is in the player
  const reach = story ? 300 : 130;
  const points = 111;
  const ridgeline = new Path2D();
  ridgeline.moveTo(0, ground);
  let [px, py] = [0, ground];
  for (let i = 0; i < points; i++) {
    const at = Math.abs(i - (points - 1) / 2) / ((points - 1) / 2);
    const level = sound ? (sound[Math.floor(at * (sound.length - 1))] ?? 0) : 0;
    const x = (i / (points - 1)) * width;
    const y = ground - level * Math.cos((at * Math.PI) / 2) ** 0.5 * reach;
    ridgeline.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
    [px, py] = [x, y];
  }
  ridgeline.lineTo(width, ground);
  ctx.fillStyle = land;
  ctx.fill(ridgeline);
  ctx.strokeStyle = ridge;
  ctx.lineWidth = story ? 5 : 3;
  ctx.stroke(ridgeline);
  ctx.fillRect(0, ground, width, height - ground);

  // Clock of the city
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  if (data.time) {
    // "10:09 AM" is a long hour: it gets smaller before it reaches the sun.
    let size = story ? 250 : 130;
    ctx.font = narrow(size);
    size *= Math.min(1, (story ? 640 : 520) / ctx.measureText(data.time).width);
    ctx.font = narrow(size);
    ctx.fillText(data.time, margin - (story ? 8 : 4), story ? 320 : 165);
    ctx.font = plain(story ? 46 : 30, 600);
    ctx.fillText(data.place, margin, story ? 396 : 212, width * (story ? 0.62 : 0.5));
  }

  // Artwork standing on the horizon
  const size = story ? 620 : 290;
  const left = story ? margin : width - margin - size;
  const top = story ? 520 : 52;
  drawArt(ctx, data, left, top, size);

  // Name
  const code = story ? 210 : 132;
  const nameWidth = width - margin * 2 - (story ? 0 : code + 40);
  let nameSize = story ? 92 : 56;
  let lines: string[] = [];
  for (; nameSize > (story ? 54 : 40); nameSize -= 4) {
    ctx.font = wide(nameSize);
    lines = wrap(station.name, nameWidth, 99, (line) => ctx.measureText(line).width);
    if (lines.length <= (story ? 3 : 1)) break;
  }
  ctx.font = wide(nameSize);
  lines = wrap(station.name, nameWidth, story ? 3 : 2, (line) => ctx.measureText(line).width);
  ctx.fillStyle = '#fff';
  let y = ground + (story ? 150 : 78);
  for (const line of lines) {
    ctx.fillText(line, margin, y);
    y += nameSize * 1.06;
  }

  // Signature and the way back
  const codeLeft = width - margin - code;
  const codeTop = height - margin - code;
  drawQr(ctx, data.qr, codeLeft, codeTop, code);
  ctx.fillStyle = '#fff';
  ctx.font = wide(story ? 44 : 28);
  ctx.fillText('Radio Seeker', margin, height - margin - (story ? 58 : 0));
  ctx.globalAlpha = 0.72;
  ctx.font = plain(story ? 36 : 23);
  if (story) ctx.fillText(data.host, margin, height - margin - 6, codeLeft - margin * 2);
  else {
    ctx.textAlign = 'right';
    ctx.fillText(data.host, codeLeft - 40, height - margin, codeLeft - margin - 320);
    ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
}

function drawArt(
  ctx: CanvasRenderingContext2D,
  { station, art }: PosterData,
  x: number,
  y: number,
  size: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, size * 0.11);
  ctx.clip();
  const { logo, background } = art;
  const sharp = logo && Math.min(logo.naturalWidth, logo.naturalHeight) >= 220;
  if (background) ctx.drawImage(background, x, y, size, size);
  if (logo) {
    const box = sharp ? size : size * 0.44;
    const [bx, by] = [x + (size - box) / 2, y + (size - box) / 2];
    ctx.beginPath();
    ctx.roundRect(bx, by, box, box, sharp ? 0 : box * 0.2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.clip();
    const scale = Math.min(box / logo.naturalWidth, box / logo.naturalHeight);
    const [w, h] = [logo.naturalWidth * scale, logo.naturalHeight * scale];
    ctx.drawImage(logo, bx + (box - w) / 2, by + (box - h) / 2, w, h);
  } else {
    ctx.font = wide(size * 0.32);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(monogram(station.name), x + size / 2, y + size / 2 + size * 0.02);
  }
  ctx.restore();
}

function drawQr(
  ctx: CanvasRenderingContext2D,
  qr: boolean[][],
  x: number,
  y: number,
  size: number,
) {
  const quiet = 2;
  const cell = size / (qr.length + quiet * 2);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, size * 0.09);
  ctx.fill();
  ctx.fillStyle = '#0a1024';
  qr.forEach((row, r) => {
    row.forEach((on, c) => {
      // A hair wider than the cell, so no seams show between neighbours.
      if (on) ctx.fillRect(x + (c + quiet) * cell, y + (r + quiet) * cell, cell + 0.6, cell + 0.6);
    });
  });
}
