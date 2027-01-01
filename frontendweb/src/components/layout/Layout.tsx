import { useEffect } from 'react';
import { useAppDispatch } from '../../app/hooks';
import { useRouteTitle } from '../../hooks/usePageTitle';
import { restoreSession } from '../../features/auth/authSlice';
import { Header } from './Header';
import { CategoryNav } from './CategoryNav';
import { StickyHeader } from './StickyHeader';
import { Footer } from './Footer';
import { CartDrawer } from '../cart/CartDrawer';
import { CartAddedToast } from '../cart/CartAddedToast';
import { PageTransition } from './PageTransition';

/** Shared site chrome (Header + category nav + Footer) around every routed page. */
export function Layout() {
  const dispatch = useAppDispatch();
  useRouteTitle();

  // Confirm a stored login with the backend once per page load.
  useEffect(() => {
    void dispatch(restoreSession());
  }, [dispatch]);

  return (
    // The footer stays hidden only while the page on screen is still doing its initial load — i.e. it shows a
    // page-level skeleton (marked `data-page-loading`) so the main content isn't there yet — and fades in (200ms) once
    // the content is. Small skeletons (a counter, one section) carry no marker and never hide it, and a skeleton on a
    // page that is fading out (`aria-hidden`) doesn't count.
    <div
      id="top"
      className="flex min-h-screen flex-col bg-slate-50 [&:has(main_[data-live-page]_[data-page-loading])_footer]:invisible [&:has(main_[data-live-page]_[data-page-loading])_footer]:opacity-0 [&:has(main_[data-live-page]_[data-page-loading])_footer]:transition-none [&_footer]:transition-[opacity,visibility] [&_footer]:duration-200"
    >
      <StickyHeader />

      <Header />
      <CategoryNav />

      <main className="flex-1">
        <PageTransition />
      </main>

      <Footer />

      <CartDrawer />
      <CartAddedToast />
    </div>
  );
}
