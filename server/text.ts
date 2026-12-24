/**
 * Words as outlines. The machine that draws the previews has no fonts of its own, and this way they
 * come out in the site's: wide for names, narrow for numbers.
 */
import { create, type Font } from 'fontkit';
import { asset } from './assets';

const FILES = ['latin', 'latin-ext', 'vietnamese'];
const TIMEOUT = 2500;

export interface Face {
  size: number;
  wght: number;
  wdth: number;
  /** Between letters, as a part of the size. */
  tracking?: number;
}

export interface Written {
  width: number;
  /** Its paths, with the start of the baseline at this point. */
  at: (x: number, y: number) => string;
}

const once = <T>(make: () => T) => {
  let value: T | undefined;
  return () => {
    value ??= make();
    return value;
  };
};

const read = (file: Buffer): Font => {
  const font = create(file);
  if (!('layout' in font)) throw new Error('A collection of fonts');
  return font;
};

const own = once(() => FILES.map((name) => read(asset(`fonts/${name}.woff2`))));
const cuts = new Map<string, Font>();

function cut(font: Font, index: number, { wght, wdth }: Face): Font {
  const key = `${index} ${wght} ${wdth}`;
  const made = cuts.get(key) ?? font.getVariation({ wght, wdth });
  cuts.set(key, made);
  return made;
}

/** Chinese characters are drawn differently in each of these places. */
const HAN: Record<string, string> = { JP: 'JP', TW: 'TC', HK: 'HK', MO: 'HK', KR: 'KR' };
const SCRIPTS: [RegExp, string][] = [
  [/\p{Script=Arabic}/u, 'Noto Sans Arabic'],
  [/\p{Script=Hebrew}/u, 'Noto Sans Hebrew'],
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, 'Noto Sans JP'],
  [/\p{Script=Hangul}/u, 'Noto Sans KR'],
  [/\p{Script=Thai}/u, 'Noto Sans Thai'],
  [/\p{Script=Georgian}/u, 'Noto Sans Georgian'],
  [/\p{Script=Armenian}/u, 'Noto Sans Armenian'],
  [/\p{Script=Tamil}/u, 'Noto Sans Tamil'],
  [/\p{Script=Devanagari}/u, 'Noto Sans Devanagari'],
  [/\p{Script=Bengali}/u, 'Noto Sans Bengali'],
  [/\p{Script=Ethiopic}/u, 'Noto Sans Ethiopic'],
  [/[\p{Script=Cyrillic}\p{Script=Greek}]/u, 'Noto Sans'],
];

function familyFor(text: string, country: string): string | null {
  const known = SCRIPTS.find(([script]) => script.test(text));
  if (known) return known[1];
  return /\p{Script=Han}/u.test(text) ? `Noto Sans ${HAN[country] ?? 'SC'}` : null;
}

/** Only the letters of this name, from the library that has every script. */
async function borrow(family: string, text: string, wght: number): Promise<Font | null> {
  try {
    const letters = [...new Set(text)].sort().join('');
    const query = `family=${encodeURIComponent(family)}:wght@${wght}&text=${encodeURIComponent(letters)}`;
    const signal = AbortSignal.timeout(TIMEOUT);
    const css = await fetch(`https://fonts.googleapis.com/css2?${query}`, { signal });
    const file = /src: url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/.exec(await css.text())?.[1];
    if (!file) return null;
    const response = await fetch(file, { signal });
    return response.ok ? read(Buffer.from(await response.arrayBuffer())) : null;
  } catch {
    return null;
  }
}

/** What writes a station's name and its city. Letters nobody has are left out. */
export async function writer(text: string, country: string) {
  const latin = own();
  const has = (font: Font, letter: string) => font.hasGlyphForCodePoint(letter.codePointAt(0) ?? 0);
  const foreign = [...text].filter((l) => l.trim() && !latin.some((font) => has(font, l))).join('');
  const family = foreign && familyFor(foreign, country);
  const guest = family ? await borrow(family, `${foreign} `, 700) : null;

  return (line: string, face: Face): Written => {
    const runs: { font: Font; text: string }[] = [];
    let last: Font | undefined;
    for (const letter of line) {
      const index = latin.findIndex((font) => has(font, letter));
      const mine = index < 0 ? undefined : cut(latin[index] as Font, index, face);
      // Spaces stay with the word before them, whichever alphabet it is in.
      const font =
        !letter.trim() && last ? last : (mine ?? (guest && has(guest, letter) ? guest : undefined));
      if (!font) continue;
      const run = runs.at(-1);
      if (run && font === last) run.text += letter;
      else runs.push({ font, text: letter });
      last = font;
    }
    if (/^\P{L}*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(line)) runs.reverse();

    let x = 0;
    const paths: { d: string; x: number; y: number; k: number }[] = [];
    for (const { font, text: words } of runs) {
      const { glyphs, positions } = font.layout(words);
      const k = face.size / font.unitsPerEm;
      const gap = font === guest ? 0 : (face.tracking ?? 0) * face.size;
      glyphs.forEach((glyph, i) => {
        const position = positions[i];
        if (!position) return;
        const d = glyph.path.toSVG();
        if (d) paths.push({ d, x: x + position.xOffset * k, y: position.yOffset * k, k });
        x += position.xAdvance * k + gap;
      });
    }
    return {
      width: x,
      at: (left, baseline) =>
        paths
          .map(
            ({ d, x: dx, y, k }) =>
              `<path d="${d}" transform="translate(${(left + dx).toFixed(2)} ${(baseline - y).toFixed(2)}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})"/>`,
          )
          .join(''),
    };
  };
}

export type Write = Awaited<ReturnType<typeof writer>>;

/** Breaks between words into at most `most` lines, or null when it does not fit. */
export function breakLines(write: Write, text: string, face: Face, room: number, most: number) {
  const lines: Written[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (write(longer, face).width <= room) {
      line = longer;
      continue;
    }
    if (!line || write(word, face).width > room || lines.length + 1 === most) return null;
    lines.push(write(line, face));
    line = word;
  }
  if (line) lines.push(write(line, face));
  return lines;
}
