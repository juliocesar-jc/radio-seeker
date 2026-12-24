const COMBINING = /\p{M}+/gu;
const NON_WORD = /[^\p{L}\p{N}&]+/gu;

/** Lowercase, accent-free, punctuation-free text: "São João — FM!" → "sao joao fm". */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(COMBINING, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(NON_WORD, ' ')
    .trim();
}
