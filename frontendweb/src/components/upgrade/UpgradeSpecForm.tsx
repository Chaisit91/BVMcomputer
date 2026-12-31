import { useState, type FormEvent, type ReactNode } from 'react';
import { FiArrowRight } from 'react-icons/fi';
import { categoryIcons } from '../home/categoryIcons';
import { SpecSearchField } from './SpecSearchField';
import { IncompleteSpecModal } from './IncompleteSpecModal';
import { cn } from '../../lib/cn';
import { formatTHB } from '../../lib/format';
import {
  specFieldDomId,
  specFieldOrder,
  specFields,
  validateUpgradeSpec,
  type UpgradeSpecFieldId,
} from '../../data/upgrade/upgradeSpecFields';
import type { UpgradeComponentKey, UpgradeProduct, UpgradeSelection } from '../../types/upgrade';

/** Quick picks under the budget box — the customer can still type any amount. */
const budgetPresets = [5000, 10000, 20000, 30000];

const usageOptions = ['เล่นเกม (Gaming)', 'ทำงาน (Work)', 'สตรีมมิ่ง (Streaming)', 'ตัดต่อ/กราฟิก (Creator)', 'ใช้งานทั่วไป (General)'];

/** "เล่นเกม (Gaming)" → "เล่นเกม": the stored value stays the same, the button reads shorter. */
const usageLabel = (option: string) => option.replace(/\s*\(.*\)\s*$/, '');

interface UpgradeSpecFormProps {
  selection: UpgradeSelection;
  onSelectComponent: (key: UpgradeComponentKey, product: UpgradeProduct) => void;
  onClearComponent: (key: UpgradeComponentKey) => void;
  budget: string;
  onBudgetChange: (value: string) => void;
  usage: string;
  onUsageChange: (value: string) => void;
  /** Continues to step 2 — only called once every required field is filled. */
  onSelectParts: () => void;
}

export function UpgradeSpecForm({
  selection,
  onSelectComponent,
  onClearComponent,
  budget,
  onBudgetChange,
  usage,
  onUsageChange,
  onSelectParts,
}: UpgradeSpecFormProps) {
  // Errors only show after the first submit attempt, then update live as fields get filled.
  const [submitted, setSubmitted] = useState(false);
  const [showIncompleteModal, setShowIncompleteModal] = useState(false);
  const errors = submitted ? validateUpgradeSpec({ selection, budget, usage }) : {};
  const filledCount = specFields.filter((field) => selection[field.key]).length;

  // What's filled in the other fields, so each field only suggests parts that go with them.
  const otherPicksFor = (key: UpgradeComponentKey) =>
    Object.fromEntries(
      Object.entries(selection).flatMap(([k, product]) => (k !== key && product ? [[k, product.productId]] : [])),
    ) as Partial<Record<UpgradeComponentKey, string>>;

  // Handles both the button click and pressing Enter inside a field. Re-validates on every attempt.
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitted(true);

    const nextErrors = validateUpgradeSpec({ selection, budget, usage });
    if (specFieldOrder.some((id) => nextErrors[id])) {
      // Stay on this page: no navigation, no analysis, nothing cleared.
      setShowIncompleteModal(true);
      return;
    }
    onSelectParts();
  };

  // After the modal closes, bring the first field that still needs attention into view.
  const focusFirstInvalid = () => {
    const current = validateUpgradeSpec({ selection, budget, usage });
    const firstInvalid = specFieldOrder.find((id) => current[id]);
    if (!firstInvalid) return;
    const element = document.getElementById(specFieldDomId(firstInvalid));
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    element?.focus({ preventScroll: true });
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7"
    >
      <h2 className="text-lg font-semibold text-ink">สเปคคอมที่ใช้อยู่ตอนนี้</h2>
      <p className="mb-5 mt-1 text-sm text-slate-500">ค้นหารุ่นของแต่ละชิ้น ถ้าไม่แน่ใจรุ่นไหน เลือกรุ่นที่ใกล้เคียงที่สุดได้</p>

      <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
        {specFields.map((field) => (
          <SpecSearchField
            key={field.key}
            inputId={specFieldDomId(field.key)}
            component={field.key}
            label={field.label}
            placeholder={field.placeholder}
            required={field.required}
            error={errors[field.key]}
            icon={categoryIcons[field.key]}
            value={selection[field.key] ?? null}
            onSelect={(product) => onSelectComponent(field.key, product)}
            onClear={() => onClearComponent(field.key)}
            otherPicks={otherPicksFor(field.key)}
          />
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 border-t border-slate-100 pt-5 sm:grid-cols-2">
        <ExtraField id="budget" label="งบประมาณที่ต้องการอัปเกรด" error={errors.budget}>
          <div
            className={cn(
              'flex h-11 items-center rounded-lg border bg-white px-3.5 transition-colors',
              errors.budget ? 'border-red-300 focus-within:border-red-400' : 'border-slate-200 hover:border-slate-300 focus-within:border-ink',
            )}
          >
            <span className="text-sm text-slate-400">฿</span>
            <input
              id={specFieldDomId('budget')}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="15,000"
              value={budget ? Number(budget).toLocaleString('en-US') : ''}
              // Whole baht only ("15000.50" → 15000), kept without commas; shown with them.
              onChange={(e) => onBudgetChange(e.target.value.replace(/\..*$/, '').replace(/\D/g, '').replace(/^0+/, '').slice(0, 7))}
              aria-required="true"
              aria-invalid={errors.budget ? true : undefined}
              className="h-full w-full min-w-0 bg-transparent px-2 text-sm text-ink outline-none placeholder:text-slate-300"
            />
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {budgetPresets.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => onBudgetChange(String(amount))}
                className={cn(
                  'transition-colors',
                  budget === String(amount) ? 'font-semibold text-ink underline underline-offset-4' : 'text-slate-400 hover:text-ink',
                )}
              >
                {formatTHB(amount)}
              </button>
            ))}
          </div>
        </ExtraField>

        <ExtraField id="usage" label="ใช้งานหลักเพื่อ" error={errors.usage}>
          <div id={specFieldDomId('usage')} tabIndex={-1} role="radiogroup" aria-required="true" className="flex flex-wrap gap-2 outline-none">
            {usageOptions.map((option) => {
              const active = usage === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onUsageChange(option)}
                  className={cn(
                    'h-9 rounded-lg border px-3 text-[13px] transition-colors',
                    active
                      ? 'border-ink bg-ink text-white'
                      : errors.usage
                        ? 'border-red-200 text-slate-600 hover:border-slate-300'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:text-ink',
                  )}
                >
                  {usageLabel(option)}
                </button>
              );
            })}
          </div>
        </ExtraField>
      </div>

      <div className="mt-6 flex flex-col-reverse items-stretch gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-400">
          กรอกแล้ว {filledCount}/{specFields.length} ชิ้น · ข้อมูลใช้เพื่อแนะนำชิ้นส่วนเท่านั้น ไม่มีการบันทึก
        </p>
        <button
          type="submit"
          className="flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
        >
          ถัดไป: เลือกชิ้นส่วนอัปเกรด
          <FiArrowRight size={16} aria-hidden="true" />
        </button>
      </div>

      <IncompleteSpecModal
        open={showIncompleteModal}
        onClose={() => setShowIncompleteModal(false)}
        onClosed={focusFirstInvalid}
      />
    </form>
  );
}

function ExtraField({ id, label, error, children }: { id: UpgradeSpecFieldId; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={specFieldDomId(id)} className="text-[13px] font-medium text-slate-600">
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}
