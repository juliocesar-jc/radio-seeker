import type { CatalogApi, CatalogInfo, Method, Request, Response } from './protocol';

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, { resolve: (value: never) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<Response>) => {
    const call = pending.get(data.id);
    pending.delete(data.id);
    if (data.ok) call?.resolve(data.value as never);
    else call?.reject(new Error(data.error));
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

let opening: Promise<CatalogInfo> | null = null;

/** Safe to call from anywhere, any number of times: the catalog is downloaded once. */
export function openCatalog(): Promise<CatalogInfo> {
  opening ??= call('open', new URL(`${import.meta.env.BASE_URL}catalog`, location.href).href).catch(
    (error) => {
      opening = null;
      throw error;
    },
  );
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
