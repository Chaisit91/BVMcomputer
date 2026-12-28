import { cn } from '../../lib/cn';

interface SliderArrowProps {
  side: 'left' | 'right';
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /**
   * Where the arrow sits and when it may show, e.g. '-left-5 max-md:hidden'. Its slider must carry the
   * `group/slider` class: the arrow appears when that element is hovered or holds focus.
   */
  className?: string;
}

function ChevronIcon({ side }: { side: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={side === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}

/**
 * Frosted-glass edge arrow for sliders. The outer span handles show/hide (fades and slides out from
 * the inside when the slider is hovered or focused; always shown on touch screens, which can't
 * hover). The button handles its own hover (turns red, nudges outward, grows) and press, so the two
 * kinds of movement never fight over the same transform.
 */
export function SliderArrow({ side, label, onClick, disabled = false, className }: SliderArrowProps) {
  const left = side === 'left';
  return (
    <span
      className={cn(
        'pointer-events-none absolute top-1/2 z-20 -translate-y-1/2 scale-90 opacity-0 transition duration-300 ease-out',
        'group-hover/slider:pointer-events-auto group-hover/slider:translate-x-0 group-hover/slider:scale-100 group-hover/slider:opacity-100',
        'group-focus-within/slider:pointer-events-auto group-focus-within/slider:translate-x-0 group-focus-within/slider:scale-100 group-focus-within/slider:opacity-100',
        '[@media(hover:none)]:pointer-events-auto [@media(hover:none)]:translate-x-0 [@media(hover:none)]:scale-100 [@media(hover:none)]:opacity-100',
        left ? 'translate-x-2.5' : '-translate-x-2.5',
        className,
      )}
    >
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className={cn(
          'flex h-[46px] w-[38px] items-center justify-center rounded-xl border border-slate-200 bg-white/90 text-ink shadow-lg backdrop-blur-md transition duration-200 ease-out',
          'enabled:hover:scale-105 enabled:hover:border-brand enabled:hover:bg-brand enabled:hover:text-white enabled:hover:shadow-[0_10px_24px_-6px_rgba(220,38,38,0.55)] enabled:active:scale-95',
          left ? 'enabled:hover:-translate-x-0.5' : 'enabled:hover:translate-x-0.5',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50',
          'disabled:cursor-not-allowed disabled:text-slate-300',
        )}
      >
        <ChevronIcon side={side} />
      </button>
    </span>
  );
}
