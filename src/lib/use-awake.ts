import { useEffect, useState } from 'react';

const STIRS = ['pointermove', 'pointerdown', 'keydown', 'focusin'] as const;

/** True while someone is there, and for a while after. */
export function useAwake(hideAfter: number) {
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const stir = () => {
      setAwake(true);
      clearTimeout(timer);
      timer = setTimeout(() => setAwake(false), hideAfter);
    };
    stir();
    for (const type of STIRS) window.addEventListener(type, stir);
    return () => {
      clearTimeout(timer);
      for (const type of STIRS) window.removeEventListener(type, stir);
    };
  }, [hideAfter]);
  return awake;
}
