import { create } from 'zustand';
import type { CatalogApi, CatalogInfo, Method, News, Request, Response } from './protocol';

/** `revision` changes with every new answer to expect, `edition` when the row numbers changed too. */
export const useCatalogAge = create(() => ({ revision: 0, edition: 0 }));

let worker: Worker | null = null;
let nextId = 0;
let opening: Promise<CatalogInfo> | null = null;
let opened = false;
const pending = new Map<number, { resolve: (value: never) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<Response | News>) => {
    if ('news' in data) {
      if (data.news === 'replaced') opening = Promise.resolve(data.info);
      const { revision, edition } = useCatalogAge.getState();
      useCatalogAge.setState({
        revision: revision + 1,
        edition: edition + (data.news === 'replaced' ? 1 : 0),
      });
      return;
    }
    const call = pending.get(data.id);
    pending.delete(data.id);
    if (data.ok) call?.resolve(data.value as never);
    else call?.reject(new Error(data.error));
  };
  // A worker that could not even start answers nothing: without this, everyone would wait forever.
  worker.onerror = () => {
    worker?.terminate();
    worker = null;
    if (opened) opening = null;
    opened = false;
    const calls = [...pending.values()];
    pending.clear();
    for (const { reject } of calls) reject(new Error('The catalog worker stopped'));
  };
  return worker;
}

function call<M extends Method>(
  method: M,
  ...args: Parameters<CatalogApi[M]>
): Promise<ReturnType<CatalogApi[M]>> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, method, args } satisfies Request);
  });
}

/** Safe to call from anywhere, any number of times: the catalog is downloaded once. */
export function openCatalog(): Promise<CatalogInfo> {
  // The one that came with the app, and the one refreshed every day without a new version of it.
  const open = () =>
    call(
      'open',
      ['catalog', 'daily'].map((folder) => new URL(`/${folder}`, location.href).href),
    );
  // One stumble of the network is not worth an error on the screen.
  opening ??= open()
    .catch(open)
    .then((info) => {
      opened = true;
      return info;
    })
    .catch((error) => {
      opening = null;
      throw error;
    });
  return opening;
}

type AsyncCatalog = {
  [M in Exclude<Method, 'open'>]: (
    ...args: Parameters<CatalogApi[M]>
  ) => Promise<ReturnType<CatalogApi[M]>>;
};

/** Every query waits for the catalog, so callers never deal with load order. */
export const catalog = new Proxy({} as AsyncCatalog, {
  get:
    (_, method: Exclude<Method, 'open'>) =>
    async (...args: never[]) => {
      await openCatalog();
      return call(method, ...(args as unknown as Parameters<CatalogApi[typeof method]>));
    },
});
