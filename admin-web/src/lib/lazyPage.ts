import { lazy, type ComponentType } from 'react'

/** A page whose code is downloaded when it is opened, so signing in doesn't wait for every other page. */
export function lazyPage<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- keeps the page's own props type
  return lazy(() => load().then((module) => ({ default: module[name] as M[K] & ComponentType<any> })))
}
