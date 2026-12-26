import { lazy, type ComponentType } from 'react';

const loaders: (() => Promise<unknown>)[] = [];

/** A page whose code is downloaded separately, so the first visit only waits for the page being opened. */
export function lazyPage<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  loaders.push(load);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- keeps the page's own props type
  return lazy(() => load().then((module) => ({ default: module[name] as M[K] & ComponentType<any> })));
}

/** Fetches the remaining pages in the background once the browser is idle, so later navigation is instant. */
export function preloadPages() {
  const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 2000));
  idle(async () => {
    for (const load of loaders) await load().catch(() => {}); // offline: it is simply fetched when opened
  });
}
