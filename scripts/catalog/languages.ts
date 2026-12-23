const CODES =
  'af am ar az be bg bn bs ca cs cy da de el en eo es et eu fa fi fil fo fr ga gl gu ha he hi hr ht hu hy id is it ja ka kk km kn ko ku ky lb lo lt lv mg mi mk ml mn mr ms mt my ne nl no or pa pl ps pt qu rm ro ru rw sd si sk sl so sq sr sv sw ta te tg th ti tk tl tr tt ug uk ur uz vi wo xh yi yo zh zu'.split(
    ' ',
  );

const names = new Intl.DisplayNames(['en'], { type: 'language' });
const byName = new Map(CODES.map((code) => [(names.of(code) ?? code).toLowerCase(), code]));

const ALIASES: Record<string, string> = {
  'brazilian portuguese': 'pt',
  'português (brasil)': 'pt',
  'português brasil': 'pt',
  português: 'pt',
  portugues: 'pt',
  español: 'es',
  castellano: 'es',
  deutsch: 'de',
  français: 'fr',
  italiano: 'it',
  mandarin: 'zh',
  cantonese: 'zh',
  'american english': 'en',
  'british english': 'en',
  farsi: 'fa',
  русский: 'ru',
  'modern greek': 'el',
  tagalog: 'fil',
  tl: 'fil',
  nb: 'no',
  nn: 'no',
  yue: 'zh',
  cmn: 'zh',
};

/** Countries where guessing a single language would be wrong too often. */
const MULTILINGUAL = new Set(
  'BE CH CA IN ZA SG LU CY BA KE NG CM PH MY LK AF MA DZ TN AE HK'.split(' '),
);

function toCode(value: string): string | null {
  const key = value.trim().toLowerCase();
  if (!key) return null;
  const alias = ALIASES[key] ?? byName.get(key);
  if (alias) return alias;
  try {
    // Canonicalisation also turns ISO 639-2 codes into their two-letter form ("spa" → "es").
    const canonical = new Intl.Locale(key.split(/[-_]/)[0] ?? key).language;
    return ALIASES[canonical] ?? (CODES.includes(canonical) ? canonical : null);
  } catch {
    return null;
  }
}

export function languageCodes(codes: string[], languageNames: string[]): string[] {
  const fromCodes = codes.map(toCode).filter((c) => c !== null);
  const found = fromCodes.length ? fromCodes : languageNames.map(toCode).filter((c) => c !== null);
  return [...new Set(found)].slice(0, 3);
}

export function likelyLanguage(country: string): string | null {
  if (!country || MULTILINGUAL.has(country)) return null;
  return toCode(new Intl.Locale(`und-${country}`).maximize().language ?? '');
}
