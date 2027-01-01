import { Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import {
  UNSAFE_LocationContext as LocationContext,
  useLocation,
  useNavigationType,
  useOutlet,
  type Location,
  type NavigationType,
} from 'react-router-dom';
import { cn } from '../../lib/cn';

/** How long a page stays on screen fading out once the customer has moved on. */
const LEAVE_MS = 150;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Only seen when a page is opened before its code has arrived; keeps the footer from jumping up. */
const pageLoading = <div data-page-loading="" className="min-h-[80vh] bg-slate-50" />;

/** A page as it was rendered: its routed content and the URL it was opened with. */
interface PageSnapshot {
  outlet: ReactElement | null;
  location: Location;
  navigationType: NavigationType;
}

interface LeavingPage extends PageSnapshot {
  /** Pathname of the page that is leaving — also its React key, so it is the same mounted page, not a copy. */
  path: string;
  /** Order the page was opened in (see `PageTransition`): keeps its place in the DOM when it changes role. */
  seq: number;
  /** How far the window was scrolled when it left, so the fading page stays where the customer last saw it. */
  scrolled: number;
}

interface PageSlotProps extends PageSnapshot {
  /** The page's pathname (its React key). */
  path: string;
  /** Fading out underneath the live page. */
  leaving: boolean;
  scrolled?: number;
  onGone?: (path: string) => void;
}

/**
 * One page in the cross-fade. The page is the same component whether it is live or leaving, so when the customer
 * moves on it stays mounted (state, images and scroll position intact) and only starts fading.
 *
 * The fade-out starts from the page's opacity *at that moment* — a page that was itself still fading in (the customer
 * clicked again straight away) fades out from where it was instead of snapping to fully visible first.
 */
function PageSlot({ outlet, location, navigationType, path, leaving, scrolled = 0, onGone }: PageSlotProps) {
  const ref = useRef<HTMLDivElement>(null);
  const context = useMemo(() => ({ location, navigationType }), [location, navigationType]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!leaving || !element) return;

    // Read before anything is animated: if the entrance is still running this is its current opacity, else 1.
    const from = getComputedStyle(element).opacity;
    const fade = element.animate?.({ opacity: [from, '0'] }, { duration: LEAVE_MS, easing: 'ease-out', fill: 'forwards' });
    const timer = window.setTimeout(() => onGone?.(path), LEAVE_MS);

    return () => {
      window.clearTimeout(timer);
      if (!fade) return;
      // Still fading when this page is needed again (the customer came straight back to it): play the fade back so
      // it returns to full opacity smoothly instead of jumping. When the page is simply removed this is harmless.
      fade.onfinish = () => fade.cancel();
      fade.reverse();
    };
  }, [leaving, path, onGone]);

  return (
    <div
      ref={ref}
      inert={leaving}
      aria-hidden={leaving || undefined}
      data-live-page={leaving ? undefined : ''}
      style={leaving ? { transform: `translateY(${-scrolled}px)` } : undefined}
      className={cn('col-start-1 row-start-1 self-start animate-page-in', leaving && 'pointer-events-none')}
    >
      <LocationContext.Provider value={context}>
        <Suspense fallback={pageLoading}>{outlet}</Suspense>
      </LocationContext.Provider>
    </div>
  );
}

/**
 * Cross-fades between routed pages. On a route change the new page mounts at once and fades in (240ms) while
 * sliding up 8px, and the page that was on screen stays underneath it just long enough to fade out (150ms), so
 * the two overlap: there is never a blank frame between them, nothing waits on the network, and no spinner is
 * involved — whatever the new page shows while its data loads (its own skeleton) fades in like the rest of it.
 *
 * Two details keep it from ever showing a hole: the fading page is the very same mounted page (keyed by its
 * path, so React keeps it instead of rendering a copy that would lose its state and images), and every page sits
 * in the same grid cell, so the content area stays as tall as the tallest page while they overlap and the
 * footer never jumps up underneath a half-faded page.
 *
 * Clicking through pages faster than the fade just keeps going: each page that is replaced starts fading out from
 * the opacity it had reached and is removed after its own 150ms, so nothing is cut off, nothing waits for another
 * animation, and the last page chosen is always the one that ends up on screen.
 *
 * It works without touching routing: the router has already moved to the new URL, so the old page is rendered
 * from a snapshot of its outlet, wrapped in its own location so it keeps seeing the URL it was opened with
 * (search params, route state). Pages are keyed by pathname only: a query-string change (filters, search) or any
 * in-page action never replays the animation. With `prefers-reduced-motion` the page swaps instantly.
 */
export function PageTransition() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const outlet = useOutlet();
  const [reducedMotion] = useState(prefersReducedMotion);

  // The mounted page, how the customer got to it (PUSH / REPLACE / POP), and when it was opened (`seq`).
  const [shown, setShown] = useState({ path: location.pathname, via: navigationType, seq: 0 });
  // Highest `seq` handed out so far.
  const [lastSeq, setLastSeq] = useState(0);
  // What is currently on screen — kept current for the same page, so it is exactly what fades out on the next change.
  const [onScreen, setOnScreen] = useState<PageSnapshot>({ outlet, location, navigationType });
  // Pages fading out underneath the live one (usually none, one while navigating, more only if clicks come in faster than the fade).
  const [leaving, setLeaving] = useState<LeavingPage[]>([]);

  if (!reducedMotion && shown.path !== location.pathname) {
    // Another page: it takes over, and the one that was on screen starts fading out.
    // (Scroll is only reset for new pages, never for Back / Forward, which the browser restores itself.)
    const leave: LeavingPage = {
      ...onScreen,
      path: shown.path,
      seq: shown.seq,
      scrolled: navigationType === 'POP' ? 0 : window.scrollY,
    };
    // Coming back to a page that is still fading out takes it over again (same page, same place in the DOM) instead
    // of showing it twice.
    const returning = leaving.find((page) => page.path === location.pathname);
    const seq = returning ? returning.seq : lastSeq + 1;
    if (!returning) setLastSeq(seq);
    setShown({ path: location.pathname, via: navigationType, seq });
    setLeaving((current) => [...current.filter((page) => page.path !== location.pathname && page.path !== leave.path), leave]);
    setOnScreen({ outlet, location, navigationType });
  } else if (onScreen.location !== location) {
    setOnScreen({ outlet, location, navigationType });
  }

  const removeLeaving = useCallback((path: string) => {
    setLeaving((current) => current.filter((page) => page.path !== path));
  }, []);

  // A new page opens at its top (like a normal page load). Same commit that mounts it, so it never appears
  // mid-scroll; the fading page is shifted by the same amount (`scrolled`) and so doesn't visibly move.
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (mounted.current && shown.via !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    mounted.current = true;
  }, [shown]);

  if (reducedMotion) {
    return (
      <div key={location.pathname} data-live-page="">
        <Suspense fallback={pageLoading}>{outlet}</Suspense>
      </div>
    );
  }

  // One flat list in the order the pages were opened (the live page is normally the newest, so last), so React keeps
  // each page's DOM node — and with it its running animation — when it changes role between live and leaving.
  const pages = [
    ...leaving.map((page) => ({
      seq: page.seq,
      slot: (
        <PageSlot
          key={page.path}
          path={page.path}
          outlet={page.outlet}
          location={page.location}
          navigationType={page.navigationType}
          scrolled={page.scrolled}
          leaving
          onGone={removeLeaving}
        />
      ),
    })),
    {
      seq: shown.seq,
      slot: (
        <PageSlot
          key={shown.path}
          path={shown.path}
          outlet={outlet}
          location={location}
          navigationType={navigationType}
          leaving={false}
        />
      ),
    },
  ]
    .sort((a, b) => a.seq - b.seq)
    .map(({ slot }) => slot);

  return (
    // One grid cell shared by every page (`minmax(0,1fr)` pins the column to the container width). While fading,
    // `overflow-clip` keeps the shifted page inside the content area; it is not a scroll container, so sticky
    // elements are unaffected.
    <div className={cn('grid grid-cols-[minmax(0,1fr)]', leaving.length > 0 && 'overflow-clip')}>{pages}</div>
  );
}
