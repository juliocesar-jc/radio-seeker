import { type ComponentType, lazy } from 'react';

type Loaded<P> = Promise<{ default: ComponentType<P> }>;

/**
 * A part of the page that comes in after the first paint. Without a network, or after a new version
 * went live, it may be gone: the page then goes on without it.
 */
export function lazyPiece<P>(load: () => Loaded<P>) {
  const once = () => load().catch((): { default: ComponentType<P> } => ({ default: () => null }));
  return Object.assign(lazy(once), { preload: () => void once() });
}
