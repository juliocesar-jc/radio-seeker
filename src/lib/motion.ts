/** The three ways things move here. Springs start from the current value, so any of them can be interrupted. */
export const SPRINGS = {
  /** Small things answering a finger. */
  press: { type: 'spring', bounce: 0.2, duration: 0.35 },
  /** Things changing place. */
  move: { type: 'spring', bounce: 0.14, duration: 0.5 },
  /** The needle and the sun, which have weight. */
  follow: { type: 'spring', stiffness: 160, damping: 26 },
  /** Whole surfaces. */
  sheet: { type: 'spring', bounce: 0, duration: 0.5 },
} as const;

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_OUT_CSS = 'cubic-bezier(.22,1,.36,1)';
/** For what crosses the whole screen: leaves gently and arrives gently. */
export const EASE_IN_OUT_CSS = 'cubic-bezier(.5,0,.2,1)';

/** The listener asked for less motion, here or in the system: see `useDocumentPreferences`. */
export const isCalm = () => 'calm' in document.documentElement.dataset;
