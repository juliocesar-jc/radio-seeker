export const LOCALES = [
  { id: 'pt', label: 'Português' },
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
  { id: 'fr', label: 'Français' },
  { id: 'de', label: 'Deutsch' },
  { id: 'it', label: 'Italiano' },
] as const;

export type Locale = (typeof LOCALES)[number]['id'];

export function detectLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const match = LOCALES.find((l) => tag.toLowerCase().startsWith(l.id));
    if (match) return match.id;
  }
  return 'en';
}
