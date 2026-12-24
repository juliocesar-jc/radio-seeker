declare const __VERSION__: string;

const KEY = 'seeker:errors';
const MAX = 12;
const MAX_TEXT = 300;

interface Failure {
  at: string;
  page: string;
  text: string;
}

/** Addresses may hold what someone searched for, or the key of a room. */
export const anonymous = (text: string) =>
  text.replace(/(https?:\/\/[^\s?#)]+)[?#][^\s:)]*/g, '$1').slice(0, MAX_TEXT);

export function errors(): Failure[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((e) => typeof e?.text === 'string') : [];
  } catch {
    return [];
  }
}

export function recordError(error: unknown) {
  const where = error instanceof Error ? (error.stack?.split('\n')[1]?.trim() ?? '') : '';
  const text = anonymous(`${String(error)} ${where}`);
  const known = errors();
  // The same failure on every frame says no more than once.
  if (known.at(-1)?.text === text) return;
  const page = location.pathname.replace(/^\/(\w+)\/.*/, '/$1/…');
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify([...known, { at: new Date().toISOString(), page, text }].slice(-MAX)),
    );
  } catch {
    // Nowhere to write it down.
  }
}

/** Kept on this device. Nobody hears about it unless the listener decides to report it. */
export function watchErrors() {
  addEventListener('error', ({ error, message }) => {
    // A note of the browser about a late layout, not a failure.
    if (!message.startsWith('ResizeObserver loop')) recordError(error ?? message);
  });
  addEventListener('unhandledrejection', ({ reason }) => recordError(reason));
}

const REPOSITORY = 'https://github.com/juliocesar-jc/radio-seeker';

/** An issue with what is needed to find the problem, to be read and sent by the listener. */
export function problemUrl(): string {
  const log = errors()
    .slice(-5)
    .map(({ at, page, text }) => `${at} ${page} ${text}`)
    .join('\n');
  const body = [
    'O que aconteceu / What happened:',
    '',
    '',
    `Navegador: ${navigator.userAgent}`,
    `Tela: ${innerWidth}×${innerHeight}, instalado: ${matchMedia('(display-mode: standalone)').matches ? 'sim' : 'não'}`,
    `Versão: ${__VERSION__}`,
    ...(log ? ['', 'Erros recentes:', '```', log, '```'] : []),
  ].join('\n');
  return `${REPOSITORY}/issues/new?${new URLSearchParams({ body })}`;
}
