import type { I18n } from '@/i18n';
import { showToast } from '@/ui/toast';

/** The phone's own share sheet where there is one, the clipboard elsewhere. */
export async function shareLink(path: string, title: string, t: I18n['t']) {
  const url = new URL(path, location.origin).href;
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try {
      return await navigator.share({ title, url });
    } catch (error) {
      // Closed without choosing.
      if ((error as DOMException).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast(t('player.linkCopied'), [], { kind: 'done' });
  } catch {
    showToast(url);
  }
}

export const stationPath = (id: string) => `/station/${encodeURIComponent(id)}`;
