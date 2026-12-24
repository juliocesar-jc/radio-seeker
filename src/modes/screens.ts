/** Pages that take the whole screen: no header, no dock. */
export const isBare = (pathname: string) => /^\/(car|tv)\/?$/.test(pathname);

/** Must come from a click or key. Phones that never go full screen just open the page. */
export const goFull = () =>
  void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});

export function leaveFull() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
}
