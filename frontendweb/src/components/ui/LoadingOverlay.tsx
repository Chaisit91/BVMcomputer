import { useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn';

interface LoadingOverlayProps {
  open: boolean;
  label: string;
  /** Called once the fade-out has finished and the overlay is gone. */
  onHidden?: () => void;
}

/**
 * Full-screen frosted loading layer: the page (and any popup) stays visible, blurred, behind it.
 * No box around the spinner. Fades in (300ms) when `open` turns true and fades out (250ms, then unmounts
 * and calls `onHidden`) when it turns false. Portalled to <body> after any open dialog, so it sits on top of it; pointer-events-auto because
 * Radix turns pointer events off on <body> while a dialog is open, and the overlay must still swallow clicks.
 */
export function LoadingOverlay({ open, label, onHidden }: LoadingOverlayProps) {
  const [mounted, setMounted] = useState(open);
  // Mount as soon as it opens (state derived during render, no effect needed); unmount after the fade-out.
  if (open && !mounted) setMounted(true);
  if (!mounted) return null;

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      aria-busy={open}
      onTransitionEnd={(e) => {
        if (e.target !== e.currentTarget || e.propertyName !== 'opacity' || open) return;
        setMounted(false);
        onHidden?.();
      }}
      className={cn(
        'fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/75 backdrop-blur-md',
        'animate-[fade-in_300ms_ease-out] transition-opacity',
        open ? 'pointer-events-auto opacity-100 duration-300' : 'pointer-events-none opacity-0 duration-[250ms] ease-in',
      )}
    >
      <span className="relative block h-12 w-12" aria-hidden="true">
        {/* Outer ring: two red arcs on a faint red track, clockwise. Circumference ≈ 132 → 2 × (40 + 26). */}
        <svg viewBox="0 0 48 48" className="absolute inset-0 h-12 w-12 animate-[spin_0.9s_cubic-bezier(0.55,0.15,0.45,0.85)_infinite]">
          <circle cx="24" cy="24" r="21" fill="none" stroke="rgba(220, 38, 38, 0.2)" strokeWidth="3" />
          <circle cx="24" cy="24" r="21" fill="none" stroke="rgb(var(--brand))" strokeWidth="3" strokeLinecap="round" strokeDasharray="40 26" />
        </svg>
        {/* Inner ring: one arc, counter-clockwise. */}
        <svg viewBox="0 0 48 48" className="absolute inset-0 h-12 w-12 animate-[spin_1.2s_linear_infinite_reverse]">
          <circle cx="24" cy="24" r="13" fill="none" stroke="rgba(220, 38, 38, 0.2)" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="13" fill="none" stroke="rgb(var(--brand))" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="28 54" />
        </svg>
        {/* Pulsing core */}
        <span className="absolute left-1/2 top-1/2 -ml-1 -mt-1 h-2 w-2 animate-[core-pulse_1.2s_ease-in-out_infinite] rounded-full bg-brand" />
      </span>
      <p className="mt-3.5 text-[15px] font-medium text-ink">{label}</p>
    </div>,
    document.body,
  );
}
