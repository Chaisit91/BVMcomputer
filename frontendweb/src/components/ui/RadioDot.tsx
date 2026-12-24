import { cn } from '../../lib/cn';

/**
 * The visual of a radio button — a ring that turns BVM COMPUTER red with a red dot when chosen, light grey
 * otherwise. Drawn by hand because a native radio takes the browser's accent colour (blue). Purely
 * decorative: pair it with a real (visually hidden) radio input or `role="radio"` for the behaviour.
 */
export function RadioDot({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
        checked ? 'border-brand' : 'border-slate-300',
        className,
      )}
    >
      {checked && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}
    </span>
  );
}
