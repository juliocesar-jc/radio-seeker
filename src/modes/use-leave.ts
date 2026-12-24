import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router';
import { useCallback, useEffect, useRef } from 'react';
import { leaveFull } from './screens';

/** What remotes and keyboards send for "back". */
const BACK = ['Escape', 'Backspace', 'GoBack', 'BrowserBack'];

/** The way out of a page that takes the whole screen, back to where the person was. */
export function useLeave() {
  const { history } = useRouter();
  const canGoBack = useCanGoBack();
  const navigate = useNavigate();
  const gone = useRef(false);
  const leave = useCallback(() => {
    if (gone.current) return;
    gone.current = true;
    leaveFull();
    if (canGoBack) history.back();
    else void navigate({ to: '/' });
  }, [canGoBack, history, navigate]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!BACK.includes(event.key)) return;
      event.preventDefault();
      leave();
    };
    // In full screen, browsers keep the first Escape for themselves: this is all that is heard of it.
    const onScreen = () => {
      if (!document.fullscreenElement) leave();
    };
    // On the window: nothing on the page needs to have the focus.
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onScreen);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onScreen);
    };
  }, [leave]);
  return leave;
}
