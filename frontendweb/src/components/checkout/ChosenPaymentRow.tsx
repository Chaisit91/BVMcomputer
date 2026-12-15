import type { ReactNode } from 'react';
import type { IconType } from 'react-icons';

interface ChosenPaymentRowProps {
  method: { icon: IconType; label: string; subtitle: string; feeNote?: string };
  /** Extra detail for the option, shown inside the same box under the row (e.g. the chosen card). */
  children?: ReactNode;
}

/**
 * Checkout step 2, for payment options that have no detail list of their own (QR, COD, ...): the option
 * as in step 1 — white, light-grey border, icon, name, description — without the radio, since there is
 * nothing to choose here. (A bank transfer shows its bank panel instead.)
 */
export function ChosenPaymentRow({ method, children }: ChosenPaymentRowProps) {
  const { icon: Icon, label, subtitle, feeNote } = method;
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex min-h-[68px] items-center gap-3 p-3.5">
        <Icon size={20} className="shrink-0 text-brand" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{label}</p>
          <p className="truncate text-xs text-slate-400">{subtitle}</p>
        </div>
        {feeNote && <span className="shrink-0 text-xs font-semibold text-brand">{feeNote}</span>}
      </div>
      {children}
    </div>
  );
}
