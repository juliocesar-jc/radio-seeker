import { useEffect } from 'react';
import { create } from 'zustand';
import type { Track } from '@/player/now-playing';
import { isActive, usePlayer } from '@/player/store';

export const SITE = 'https://radio-seeker.vercel.app';
const NAME = 'Radio Seeker';

function meta(selector: string, make: () => HTMLElement, attribute: string, value: string) {
  let element = document.head.querySelector<HTMLElement>(selector);
  if (!element) {
    element = make();
    document.head.append(element);
  }
  element.setAttribute(attribute, value);
}

const usePageTitle = create<{ title: string }>(() => ({ title: '' }));

/** While something plays, the tab says what: that is how it is found among the others. */
export function useTabTitle(track: Track | null) {
  const page = usePageTitle((s) => s.title);
  const onAir = usePlayer((s) => (isActive(s.status) ? s.station?.name : undefined));
  useEffect(() => {
    const parts = onAir ? [track?.title, onAir] : [page];
    document.title = [...parts, NAME].filter(Boolean).join(' · ');
  }, [page, onAir, track]);
}

/** What the tab, the history and search engines read about the page on screen. */
export function usePage({
  title,
  description,
  path,
  hidden = false,
}: {
  /** Undefined while it is not known yet. */
  title: string | undefined;
  description?: string;
  /** The one address of this content, without filters or tracking. */
  path: string;
  /** Nothing here for a search engine. */
  hidden?: boolean;
}) {
  useEffect(() => {
    usePageTitle.setState({ title: title ?? '' });
  }, [title]);
  useEffect(() => {
    meta(
      'link[rel="canonical"]',
      () => Object.assign(document.createElement('link'), { rel: 'canonical' }),
      'href',
      `${SITE}${path}`,
    );
    if (description)
      document.head.querySelector('meta[name="description"]')?.setAttribute('content', description);
  }, [path, description]);
  useEffect(() => {
    if (!hidden) return;
    const robots = Object.assign(document.createElement('meta'), {
      name: 'robots',
      content: 'noindex',
    });
    document.head.append(robots);
    return () => robots.remove();
  }, [hidden]);
}
