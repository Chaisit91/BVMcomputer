// Stands in for React's JSX runtime in this project's own files (see `translateInterface` in vite.config.ts):
// what an element shows is translated on its way to React. Components are included because some, like the
// router's <Link>, come from libraries that draw their HTML with React's own runtime.
import type { ElementType, Key } from 'react'
import * as production from 'react/jsx-runtime'
import * as development from 'react/jsx-dev-runtime'
import { getLanguage, t } from './index'

type Props = Record<string, unknown>
const SHOWN = ['placeholder', 'title', 'aria-label', 'alt', 'label']

const child = (value: unknown) => (typeof value === 'string' ? t(value) : value)

function translate(props: Props): Props {
  // `translate="no"` marks what people wrote themselves: a customer's "ยกเลิก" must stay their own word.
  if (getLanguage() === 'th' || props.translate === 'no') return props
  const next = { ...props }
  if (Array.isArray(next.children)) next.children = next.children.map(child)
  else next.children = child(next.children)
  if (next.children === undefined) delete next.children
  for (const name of SHOWN) if (typeof next[name] === 'string') next[name] = t(next[name])
  return next
}

export const Fragment = production.Fragment
export const jsx = (type: ElementType, props: Props, key?: Key) => production.jsx(type, translate(props), key)
export const jsxs = (type: ElementType, props: Props, key?: Key) => production.jsxs(type, translate(props), key)
export const jsxDEV = (type: ElementType, props: Props, ...rest: unknown[]) =>
  (development as unknown as { jsxDEV: (...args: unknown[]) => unknown }).jsxDEV(type, translate(props), ...rest)
