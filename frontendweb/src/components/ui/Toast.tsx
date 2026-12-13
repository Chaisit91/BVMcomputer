import { useEffect } from 'react';
import { FiCheckCircle, FiInfo, FiX } from 'react-icons/fi';

interface ToastProps {
  message: string;
  /** Called when it times out or is closed — the parent removes it. */
  onDismiss: () => void;
  /** How long it stays, in ms. */
  duration?: number;
  /** 'success' (green tick, the default) or 'info' (neutral) — e.g. for "not available yet". */
  tone?: 'success' | 'info';
}

/**
 * Small success notice in the corner (top-right on desktop, top-centre on phones). The parent mounts
 * it with a message and unmounts it on `onDismiss`; give it a new `key` to restart the timer.
 */
export function Toast({ message, onDismiss, duration = 2500, tone = 'success' }: ToastProps) {
  // Real side effect: a timer that removes the notice.
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timer);
  }, [onDismiss, duration]);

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
