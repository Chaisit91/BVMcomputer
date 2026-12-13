import { cn } from '../../lib/cn';
import { RadioDot } from '../ui/RadioDot';
import { paymentBanks, type PaymentBank } from './paymentBanks';
import type { PaymentBankId } from '../../types/api';

/** Logo, thin divider, bank name — the same three parts whether the card is selectable or read-only. */
function BankIdentity({ bank }: { bank: PaymentBank }) {
  return (
    <>
      <img src={bank.logo} alt="" className="h-9 w-auto shrink-0 object-contain" />
      <span aria-hidden="true" className="h-8 w-px shrink-0 bg-slate-200" />
      <span className="min-w-0 text-sm font-semibold text-ink">{bank.label}</span>
    </>
  );
}

const cardClass = 'flex min-h-[66px] w-full items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left';

interface BankPaymentPanelProps {
  selectedBankId: PaymentBankId;
  onSelectBank: (id: PaymentBankId) => void;
  /**
   * Checkout step 2: only the chosen bank's card — no "เลือกธนาคาร" heading, no grey box around it, no
   * radio, nothing to click.
   */
  readOnly?: boolean;
}

/**
 * The "เลือกธนาคาร" panel under "โอนผ่านธนาคาร": one card per bank (just SCB for now). The whole card is the
 * click target. Every card is white with a light-grey border; the chosen one is shown by its red radio
 * alone — the same minimal style as the payment rows.
 */
export function BankPaymentPanel({ selectedBankId, onSelectBank, readOnly = false }: BankPaymentPanelProps) {
  if (readOnly) {
    return (
      <div className="flex flex-col gap-2.5">
        {paymentBanks
          .filter((bank) => bank.id === selectedBankId)
          .map((bank) => (
            <div key={bank.id} className={cardClass}>
              <BankIdentity bank={bank} />
            </div>
          ))}
      </div>
    );
  }

  return (
    <div className="px-3.5 pb-4 pt-3">
      <p className="mb-2.5 text-sm font-semibold text-ink">เลือกธนาคาร</p>

      <div role="radiogroup" aria-label="เลือกธนาคาร" className="flex flex-col gap-2.5">
        {paymentBanks.map((bank) => {
          const checked = bank.id === selectedBankId;
          return (
            <button
              key={bank.id}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onSelectBank(bank.id)}
              className={cn(cardClass, 'outline-none transition-colors duration-200 hover:border-slate-500 focus-visible:ring-2 focus-visible:ring-brand/40')}
            >
              <RadioDot checked={checked} />
              <BankIdentity bank={bank} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
