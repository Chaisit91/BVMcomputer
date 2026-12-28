import { useEffect, useRef, useState } from 'react';
import { FiShoppingCart } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectCartCount } from '../../features/cart/cartSelectors';
import { toggleCart } from '../../features/cart/cartUiSlice';
import { HeaderIconLabel } from './HeaderIconLabel';

/**
 * Easing per keyframe step (the timeline itself runs linearly). Putting a spring curve on the WHOLE timeline squeezes
 * every keyframe into the first ~100ms, so each step gets its own gentle ease-out instead; the keyframe values
 * themselves (overshoot, undershoot, settle) give the elastic feel.
 */
const STEP = 'cubic-bezier(0.33, 1, 0.68, 1)';
/** Rings + glow lifetime: the second ring ends at 130ms delay + 900ms, the glow at 800ms. */
const WAVE_MS = 1100;
/** Temporary highlight during the bounce only (never left on the button). */
const HIGHLIGHT = { backgroundColor: 'rgb(var(--red-50))', boxShadow: 'inset 0 0 0 1.5px rgb(var(--brand))' };
/** Soft multi-layer red glow around the thin ring line (mostly outward, a little inward). It fades with the ring. */
const RING_GLOW = '0 0 6px rgba(220, 38, 38, 0.6), 0 0 14px rgba(220, 38, 38, 0.35), inset 0 0 6px rgba(220, 38, 38, 0.25)';

/**
 * Navbar cart button. Each successful "add to cart" (cartUi.addPulse) plays a short reaction:
 *  - the button bounces and tilts (1 → 1.22/−8° → 0.94/4° → 1.04/−2° → 1) with a temporary pink/red highlight,
 *  - a soft red energy wave pushes out from its edge and fades, while two thin glowing red rings travel out through
 *    it (1.4x in 800ms, then 1.6x in 900ms starting 130ms later),
 *  - a soft red radial glow lights up behind it and fades,
 *  - the badge pops (1 → 1.35 → 0.92 → 1).
 *
 * Lifecycle: one timer ends a round — the wave, rings and glow leave the DOM at 1100ms. It is reset on every new add
 * and on unmount, so an older round can never clear a newer one, and nothing depends on animation events
 * (they don't fire on a hidden element or in a background tab). Each round re-keys its elements, so a quick second add
 * restarts the effect instead of stacking rings. The effect elements are opacity-0 at rest and the button's highlight
 * lives only inside its Web Animation, so afterwards the button is exactly its normal self. Transform / opacity /
 * box-shadow only — the header never shifts. Only real adds trigger it (see addPulse), never a page load.
 */
export function CartButton() {
  const dispatch = useAppDispatch();
  const count = useAppSelector(selectCartCount);
  const addPulse = useAppSelector((state) => state.cartUi.addPulse);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // A new add = addPulse moved since the last render ("store the previous value" pattern, no effect). On mount
  // prevPulse starts equal to addPulse, so opening/refreshing the page, or the sticky header mounting, never animates.
  const [prevPulse, setPrevPulse] = useState(addPulse);
  const [wavePulse, setWavePulse] = useState<number | null>(null);
  if (addPulse !== prevPulse) {
    setPrevPulse(addPulse);
    setWavePulse(addPulse);
  }

  // Real side effects: the button/badge Web Animations, and the timer that removes the rings and glow.
  useEffect(() => {
    if (wavePulse === null) return;
    const timer = window.setTimeout(() => setWavePulse(null), WAVE_MS);
    const button = buttonRef.current;
    const animations: Animation[] = [];
    if (button && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animations.push(
        button.animate(
          [
            { transform: 'scale(1) rotate(0deg)', easing: STEP },
            { transform: 'scale(1.22) rotate(-8deg)', ...HIGHLIGHT, offset: 0.25, easing: STEP },
            { transform: 'scale(0.94) rotate(4deg)', ...HIGHLIGHT, offset: 0.5, easing: STEP },
            { transform: 'scale(1.04) rotate(-2deg)', offset: 0.75, easing: STEP },
            { transform: 'scale(1) rotate(0deg)' },
          ],
          { duration: 500, easing: 'linear' },
        ),
      );
      const badge = button.querySelector<HTMLElement>('[data-header-badge]');
      if (badge) {
        animations.push(
          badge.animate(
            [
              { transform: 'scale(1)', easing: STEP },
              { transform: 'scale(1.35)', offset: 0.35, easing: STEP },
              { transform: 'scale(0.92)', offset: 0.7, easing: STEP },
              { transform: 'scale(1)' },
            ],
            { duration: 450, easing: 'linear' },
          ),
        );
      }
    }
    return () => {
      window.clearTimeout(timer);
      animations.forEach((animation) => animation.cancel());
    };
  }, [wavePulse]);

  return (
    <span className="relative inline-flex">
      {wavePulse !== null && (
        <>
          {/* Ambient glow behind everything: a soft red radial light centred on the button. */}
          <span
            key={`glow-${wavePulse}`}
            aria-hidden="true"
            data-cart-glow=""
            className="pointer-events-none absolute -inset-2 rounded-full opacity-0 animate-cart-glow motion-reduce:hidden"
            style={{
              background: 'radial-gradient(circle, rgba(220, 38, 38, 0.32) 0%, rgba(220, 38, 38, 0.14) 45%, rgba(220, 38, 38, 0) 70%)',
              boxShadow: '0 0 16px rgba(220, 38, 38, 0.18), 0 0 32px rgba(220, 38, 38, 0.12)',
            }}
          />
          {/* Energy wave: a red halo pushing out from the button's edge (box-shadow spread), fading as it goes. */}
          <span
            key={`wave-${wavePulse}`}
            aria-hidden="true"
            data-cart-wave=""
            className="pointer-events-none absolute inset-0 rounded-full opacity-0 animate-cart-wave motion-reduce:hidden"
          />
          {/* Two sonar rings from the button's edge — glowing outlines only, never a filled disc. */}
          <span
            key={`ring1-${wavePulse}`}
            aria-hidden="true"
            data-cart-sonar=""
            className="pointer-events-none absolute inset-0 rounded-full border-[1.5px] border-brand/80 opacity-0 animate-cart-sonar motion-reduce:hidden"
            style={{ boxShadow: RING_GLOW }}
          />
          <span
            key={`ring2-${wavePulse}`}
            aria-hidden="true"
            data-cart-sonar=""
            className="pointer-events-none absolute inset-0 rounded-full border-[1.5px] border-brand/60 opacity-0 animate-cart-sonar-2 motion-reduce:hidden"
            style={{ boxShadow: RING_GLOW }}
          />
        </>
      )}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => dispatch(toggleCart())}
        aria-label={`ตะกร้าสินค้า ${count} ชิ้น`}
        className="relative flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-ink transition-colors hover:bg-slate-200"
      >
        <HeaderIconLabel icon={<FiShoppingCart size={20} aria-hidden="true" className="-translate-x-px translate-y-px" />} label="ตะกร้าสินค้า" badge={count} />
      </button>
    </span>
  );
}
