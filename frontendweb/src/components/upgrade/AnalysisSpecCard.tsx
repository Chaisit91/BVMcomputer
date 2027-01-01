import { FiTrash2 } from 'react-icons/fi';
import { categoryIcons } from '../home/categoryIcons';
import { cn } from '../../lib/cn';
import { splitProductName } from '../../lib/productName';
import { upgradeSpecRows } from '../../data/upgrade/upgradeSpecRows';
import type { UpgradeComponentKey, UpgradeSelection } from '../../types/upgrade';

interface AnalysisSpecCardProps {
  currentSpec: UpgradeSelection;
  /** The effective build: step-3 choice ?? step-2 product. */
  upgrades: UpgradeSelection;
  /** Choices made on this page (step 3) — only these rows get a trash button. */
  upgradeSelections: UpgradeSelection;
  /** Drops the step-3 choice, bringing back the product picked in step 2 (or the current part). */
  onRemoveSelection: (key: UpgradeComponentKey) => void;
}

/**
 * Left column of step 3 — read-only view of the spec being analyzed (old part, or the
 * replacement in red with an "อัปเกรด" badge). Same row layout as step 2's sidebar. Rows changed
 * on this page get a trash button that undoes only the step-3 choice — the step-2 pick comes back,
 * not the original part.
 */
export function AnalysisSpecCard({ currentSpec, upgrades, upgradeSelections, onRemoveSelection }: AnalysisSpecCardProps) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card lg:sticky lg:top-20">
      <div className="mb-2 flex items-center gap-2.5">
        <span className="h-5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
        <h2 className="text-base font-bold text-ink">สเปคคอมปัจจุบันของคุณ</h2>
      </div>

      <ul className="flex flex-col divide-y divide-slate-100">
        {upgradeSpecRows.map(({ key, label }) => {
          const current = currentSpec[key];
          const upgrade = upgrades[key];
          const shown = upgrade ?? current;
          const Icon = categoryIcons[key];
          // Just the model, as in step 2 — the full name is in the tooltip.
          const shownName = shown ? splitProductName(shown.name) : null;

          return (
            <li key={key} className="flex items-start gap-3 py-2.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-50 p-1.5">
                {shown?.image ? (
                  <img src={shown.image} alt={shown.name} className="h-full w-full object-contain" />
                ) : (
                  <Icon size={24} className="text-slate-300" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold text-ink">{label}</p>
                  {upgrade && (
                    <span className="shrink-0 rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-brand">
                      อัปเกรด
                    </span>
                  )}
                </div>
                {shown && shownName ? (
                  <p
                    title={shown.name}
                    className={cn('mt-0.5 whitespace-normal break-words text-[13px] font-medium leading-[1.35]', upgrade ? 'text-brand' : 'text-ink')}
                  >
                    {shownName.model}
                  </p>
                ) : (
                  <p className="mt-0.5 text-[13px] text-slate-400">ยังไม่ได้ระบุ</p>
                )}
              </div>

              {upgradeSelections[key] && (
                <button
                  type="button"
                  aria-label={`ยกเลิกสินค้าที่เลือกในขั้นตอนนี้ ${label}`}
                  title="กลับไปใช้สินค้าที่เลือกในขั้นตอนที่ 2"
                  onClick={() => onRemoveSelection(key)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center self-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                >
                  <FiTrash2 size={17} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
