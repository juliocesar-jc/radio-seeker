import { readFileSync } from 'node:fs';

/** Fonts, flags and the app's page: `scripts/seo/server.ts` leaves them next to this code. */
export const asset = (name: string): Buffer => readFileSync(new URL(`./${name}`, import.meta.url));
