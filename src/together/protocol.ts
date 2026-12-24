/** Reactions a listener can throw in the air. They travel as a number. */
export const REACTIONS = ['heart', 'fire', 'clap', 'dance', 'laugh', 'wow'] as const;
export type Reaction = (typeof REACTIONS)[number];

/** What is on in the room. The highest turn wins, so everyone ends up on the same station. */
export type Tuned = { id: string; turn: number };

/** Each message comes from someone else's browser: it is checked before it is believed. */
export function readTuned(value: unknown): Tuned | null {
  const { id, turn } = (value ?? {}) as Partial<Record<keyof Tuned, unknown>>;
  if (typeof id !== 'string' || !id || id.length > 80) return null;
  if (typeof turn !== 'number' || !Number.isSafeInteger(turn) || turn < 0) return null;
  // A turn from the far future would leave everyone else without theirs.
  return turn < 1_000_000 ? { id, turn } : null;
}

/** Two people can turn the dial at once: the same rule on both sides picks the same station. */
export const isNewer = (next: Tuned, now: Tuned | null) =>
  !now || next.turn > now.turn || (next.turn === now.turn && next.id > now.id);

export const readReaction = (value: unknown): Reaction | null =>
  typeof value === 'number' ? (REACTIONS[value] ?? null) : null;

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE = 'abcdefghjkmnpqrstuvwxyz23456789';

const pick = (from: string, n: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => from[b % from.length]).join('');

/** Like the ones of radio amateurs. Nobody has to say who they are. */
export const newCallsign = () => `${pick(LETTERS, 2)}${pick('123456789', 1)}${pick(LETTERS, 3)}`;
export const readCallsign = (value: unknown): string | null =>
  typeof value === 'string' && /^[A-Z]{2}[1-9][A-Z]{3}$/.test(value) ? value : null;

/** Long enough that nobody walks into a room by guessing. */
export const newRoom = () => pick(CODE, 16);
export const readRoom = (hash: string): string | null =>
  /^#?([a-z2-9]{16})$/.exec(hash)?.[1] ?? null;
export const roomPath = (room: string) => `/together#${room}`;
