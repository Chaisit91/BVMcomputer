import { router, type Href } from 'expo-router';
import { Linking } from 'react-native';

/** The app screen for a storefront path typed into a banner in the admin, or null when the app has none. */
export function toAppHref(path: string): Href | null {
  const clean = path.trim().split(/[?#]/)[0].replace(/\/+$/, '');
  if (/^\/(category|product|articles)\/[^/]+/.test(clean)) return clean as Href;
  const fixed: Record<string, Href> = {
    '/build': '/build',
    '/upgrade-pc': '/upgrade',
    '/articles': '/articles',
    '/popular': '/list/popular',
    '/deals': '/list/deals',
    '/new-arrivals': '/list/new-arrivals',
    '/cart': '/cart',
  };
  return fixed[clean] ?? null;
}

/** What tapping a banner does; undefined when it leads nowhere, so it isn't shown as tappable. */
export function bannerAction(href: string | undefined): (() => void) | undefined {
  if (!href) return undefined;
  if (/^https?:\/\//i.test(href)) return () => void Linking.openURL(href).catch(() => {});
  const to = toAppHref(href);
  return to ? () => router.push(to) : undefined;
}
