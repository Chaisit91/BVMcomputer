import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { FiCheck, FiCheckCircle, FiInfo, FiTrash2, FiX } from 'react-icons/fi';

interface ToastProps {
  message: ReactNode;
  /** Called when it times out or is closed — the parent removes it. */
  onDismiss: () => void;
  /** How long it stays, in ms. */
  duration?: number;
  /** 'success' (green tick, the default) or 'info' (neutral) — e.g. for "not available yet". */
  tone?: 'success' | 'info' | 'danger';
  /**
   * 'light' (default): the small white notice in the top corner. 'dark': the black bar at the bottom centre with a
   * round icon (green tick for 'success', red bin for 'danger'), a close button and a progress bar that counts the
   * time down; hovering it pauses both, leaving resumes from where they stopped. The bar and the closing share ONE
   * clock (see the countdown effect), so the bar reaches 0% exactly when the notice closes.
   */
  variant?: 'light' | 'dark';
}

const darkTones = {
  success: { colour: '#22C55E', rgb: '34, 197, 94', Icon: FiCheck },
  danger: { colour: '#EF4444', rgb: '239, 68, 68', Icon: FiTrash2 },
} as const;

/**
 * Small success notice in the corner (top-right on desktop, top-centre on phones). The parent mounts
 * it with a message and unmounts it on `onDismiss`; give it a new `key` to restart the timer.
 */
export function Toast({ message, onDismiss, duration, tone = 'success', variant = 'light' }: ToastProps) {
  const dark = variant === 'dark';
  const stay = duration ?? (dark ? 3000 : 2500);
  // Dark only: hovering pauses the countdown; `closing` plays the exit animation.
  const [paused, setPaused] = useState(false);
  const [closing, setClosing] = useState(false);
  const barRef = useRef<HTMLSpanElement>(null);
  const spent = useRef(0); // ms of the countdown already used — the one source of truth for the bar AND the closing
  const close = useCallback(() => (dark ? setClosing(true) : onDismiss()), [dark, onDismiss]);

  // Real side effect (light): a timer that removes the notice.
  useEffect(() => {
    if (dark) return;
    const timer = window.setTimeout(onDismiss, stay);
    return () => window.clearTimeout(timer);
  }, [dark, onDismiss, stay]);

  // Real side effect (dark): ONE animation-frame clock drives both the bar's width and the closing, so they can never
  // drift apart. Time only counts while the pointer is off the notice; pausing just stops the clock and leaving it
  // continues from the time already spent, so nothing restarts however often the pointer goes in and out.
  useEffect(() => {
    if (!dark || paused || closing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      spent.current = Math.min(stay, spent.current + Math.max(0, now - last));
      last = now;
      if (barRef.current) barRef.current.style.width = `${(1 - spent.current / stay) * 100}%`;
      if (spent.current >= stay) close();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [dark, paused, closing, stay, close]);

  // Real side effect: unmount once the exit animation (200ms) has played.
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(onDismiss, 200);
    return () => window.clearTimeout(timer);
  }, [closing, onDismiss]);

  if (dark) {
    const { colour, rgb, Icon } = darkTones[tone === 'danger' ? 'danger' : 'success'];
    return (
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
        <div
          role="status"
          aria-live="polite"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className={`pointer-events-auto relative flex max-w-full items-center gap-3.5 overflow-hidden rounded-[14px] bg-[#18181B] px-4 pb-[18px] pt-3.5 text-white shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] motion-reduce:animate-none ${closing ? 'animate-toast-out' : 'animate-toast-in'}`}
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-white"
            style={{ backgroundColor: `rgba(${rgb}, 0.18)`, borderColor: colour, boxShadow: `0 0 12px rgba(${rgb}, 0.45)` }}
          >
            <Icon size={18} strokeWidth={2.5} />
          </span>
          <span className="min-w-0 text-[15px] font-normal leading-6">{message}</span>
          <button
            type="button"
            onClick={close}
            aria-label="ปิดการแจ้งเตือน"
            className="ml-2 shrink-0 rounded-full p-1 text-zinc-400 outline-none transition-colors hover:text-zinc-200 focus-visible:ring-2 focus-visible:ring-white/50"
          >
            <FiX size={18} aria-hidden="true" />
          </button>
          <span
            ref={barRef}
            aria-hidden="true"
            data-toast-progress=""
            className="absolute bottom-0 left-0 h-[3px] w-full"
            style={{ backgroundColor: colour }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-x-4 top-20 z-[60] mx-auto flex max-w-sm animate-fade-in items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm text-ink shadow-card sm:inset-x-auto sm:right-6 ${tone === 'info' ? 'border-slate-200' : 'border-emerald-100'}`}
    >
      {tone === 'info' ? (
        <FiInfo size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
      ) : (
        <FiCheckCircle size={18} className="shrink-0 text-emerald-500" aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="ปิดการแจ้งเตือน"
        className="shrink-0 rounded-full p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-ink"
      >
        <FiX size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
