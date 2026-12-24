import { motionValue } from 'motion/react';
import { create } from 'zustand';

/** The player is being pulled out of the dock, and is not open yet. */
export const useRise = create<{ rising: boolean }>(() => ({ rising: false }));

/** From the top of the screen to the edge of the player, while a finger holds it. */
export const riseTop = motionValue(0);

/** Pulled this far up, letting go opens the player. */
export const RISE_PX = 110;
const FLICK = 500;

export const opens = (up: number, speed: number) =>
  speed < -FLICK ? up > 24 : up > RISE_PX && speed < FLICK;

/**
 * The player starts below the screen, and the finger starts on the dock: the edge catches up with
 * it first, and from there on they go together.
 */
export function edgeAt(up: number, finger: number, height: number) {
  const behind = height - finger;
  return Math.max(0, height - Math.max(0, up) - Math.min(behind, Math.max(0, up) * 1.4));
}
