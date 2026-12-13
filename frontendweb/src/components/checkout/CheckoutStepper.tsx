import { FiCheck } from 'react-icons/fi';
import { cn } from '../../lib/cn';

export type CheckoutStep = 1 | 2 | 3;

/** The same three steps on every checkout screen — only which one is current changes. */
const steps: { id: CheckoutStep; label: string }[] = [
  { id: 1, label: 'รายละเอียด' },
  { id: 2, label: 'ตรวจสอบคำสั่งซื้อ' },
  { id: 3, label: 'ชำระเงิน' },
];

interface CheckoutStepperProps {
  /** The step the customer is on: earlier steps show as done (✓, red), this one red, later ones grey. */
  current: CheckoutStep;
  /** Makes a finished step clickable (to go back and change something). Leave out to show them as plain steps. */
  onStepSelect?: (step: CheckoutStep) => void;
}

/**
 * Step indicator at the top of checkout. Each step sits in a fixed-width column so differing label
 * lengths never throw off the spacing between circles; connectors get a fixed width and are nudged to
 * the circle's own vertical center (half its height).
 */
export function CheckoutStepper({ current, onStepSelect }: CheckoutStepperProps) {
  return (
    <ol className="mb-6 flex items-start justify-center" aria-label="ขั้นตอนการสั่งซื้อ">
      {steps.map((step, index) => {
        const done = step.id < current;
        const active = step.id === current;
        const circle = (
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
              done || active ? 'bg-brand text-white' : 'bg-slate-200 text-slate-500',
            )}
          >
            {done ? <FiCheck size={16} strokeWidth={3} aria-hidden="true" /> : step.id}
          </span>
        );
        const label = (
          <span
            className={cn(
              'hidden text-center text-xs font-medium sm:block',
              // Finished and current steps are red, upcoming ones grey.
              active || done ? 'text-brand' : 'text-slate-400',
            )}
          >
            {step.label}
          </span>
        );
        return (
          <li key={step.id} className="flex items-start" aria-current={active ? 'step' : undefined}>
            {done && onStepSelect ? (
              // A finished step can be reopened (e.g. to change the address or the coupon).
              <button
                type="button"
                onClick={() => onStepSelect(step.id)}
                aria-label={`${step.label} (เสร็จสิ้น) — กลับไปแก้ไข`}
                className="flex w-16 flex-col items-center gap-1.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand/40 sm:w-28"
              >
                {circle}
                {label}
              </button>
            ) : (
              <div className="flex w-16 flex-col items-center gap-1.5 sm:w-28">
                {circle}
                {label}
              </div>
            )}
            {index < steps.length - 1 && (
              <span className={cn('mt-4 h-px w-6 shrink-0 sm:w-12', done ? 'bg-brand' : 'bg-slate-200')} aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}
