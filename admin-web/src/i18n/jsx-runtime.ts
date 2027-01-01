// Stands in for React's JSX runtime in this project's own files (see `translateInterface` in vite.config.ts):
// what an element shows is translated on its way to React. Components are included because some, like the
// router's <Link>, come from libraries that draw their HTML with React's own runtime.
import type { ElementType, Key } from 'react'
import * as production from 'react/jsx-runtime'
import * as development from 'react/jsx-dev-runtime'
import { getLanguage, hasTyped, t, unmark } from './index'

type Props = Record<string, unknown>
const SHOWN = ['placeholder', 'title', 'aria-label', 'alt', 'label']
const OWN = new Set(['placeholder', 'title', 'alt', 'label'])

// A component hands its children on to an element, which would translate them there: typed text travels inside a
// fragment, already on its way to React.
const child = (type: ElementType) => (value: unknown) => {
  if (typeof value !== 'string') return value
  const shown = t(value)
  if (!hasTyped(shown)) return shown
  return typeof type === 'string' ? unmark(shown) : production.jsx(production.Fragment, { children: unmark(shown) })
}

function translate(type: ElementType, props: Props): Props {
  // `translate="no"` marks what people wrote themselves: a customer's "ยกเลิก" must stay their own word.
  if (getLanguage() === 'th' || props.translate === 'no') return props
  const next = { ...props }
  if (Array.isArray(next.children)) next.children = next.children.map(child(type))
  else next.children = child(type)(next.children)
  if (next.children === undefined) delete next.children
  for (const name of SHOWN) {
    const value = next[name]
    if (typeof value !== 'string') continue
    const shown = t(value)
    // Our own components pass these on to an element, which takes the marks out.
    next[name] = typeof type === 'string' || !OWN.has(name) ? unmark(shown) : shown
  }
  return next
}

export const Fragment = production.Fragment
export const jsx = (type: ElementType, props: Props, key?: Key) => production.jsx(type, translate(type, props), key)
export const jsxs = (type: ElementType, props: Props, key?: Key) => production.jsxs(type, translate(type, props), key)
export const jsxDEV = (type: ElementType, props: Props, ...rest: unknown[]) =>
  (development as unknown as { jsxDEV: (...args: unknown[]) => unknown }).jsxDEV(type, translate(type, props), ...rest)
