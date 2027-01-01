import { FiAlertCircle, FiCheckCircle, FiLock, FiTrash2, FiX } from 'react-icons/fi';
import { categoryIcons } from '../home/categoryIcons';
import { cn } from '../../lib/cn';
import { splitProductName } from '../../lib/productName';
import { formatTHB } from '../../lib/format';
import { upgradeSpecRows as specRows } from '../../data/upgrade/upgradeSpecRows';
import type { UpgradeComponentKey, UpgradeSelection } from '../../types/upgrade';

interface UpgradeCurrentSpecSidebarProps {
  currentSpec: UpgradeSelection;
  upgrades: UpgradeSelection;
  onRemoveUpgrade: (key: UpgradeComponentKey) => void;
  /** The customer's budget in baht — shown against the picks' total (null = none given). */
  budget?: number | null;
  onClearUpgrades: () => void;
  onContinue: () => void;
}

/**
 * Right column of step 2. Each row shows the part the customer will end up with:
 * their current one, or — once they've picked a replacement — the new one (in red) with an
 * "อัปเกรด" badge and a trash button that puts the current part back.
 */
export function UpgradeCurrentSpecSidebar({
  currentSpec,
  upgrades,
  onRemoveUpgrade,
  budget = null,
  onClearUpgrades,
  onContinue,
}: UpgradeCurrentSpecSidebarProps) {
  const upgradeCount = specRows.filter((row) => upgrades[row.key]).length;
  const picksTotal = Object.values(upgrades).reduce((sum, p) => sum + (p?.price ?? 0), 0);

  return (
    <div className="flex flex-col gap-4 lg:sticky lg:top-20">
      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
        <div className="mb-2 flex items-center gap-2.5">
          <span className="h-5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">สเปคคอมปัจจุบันของคุณ</h2>
        </div>

        <ul className="flex flex-col divide-y divide-slate-100">
          {specRows.map(({ key, label }) => {
            const current = currentSpec[key];
            const upgrade = upgrades[key];
            const shown = upgrade ?? current;
            const Icon = categoryIcons[key];
            // Just the model: the row label already names the category, so the name's category prefix and
            // trailing codes (part number, warranty…) are left out — the full name is in the tooltip.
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

                {/* Full names, wrapping onto as many lines as they need — the row grows with them. */}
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
                    <>
                      <p
                        title={shown.name}
                        className={cn('mt-0.5 whitespace-normal break-words text-[13px] font-medium leading-[1.35]', upgrade ? 'text-brand' : 'text-ink')}
                      >
                        {shownName.model}
                      </p>
                    </>
                  ) : (
                    <p className="mt-0.5 text-[13px] text-slate-400">ยังไม่ได้ระบุ</p>
                  )}
                </div>

                {/* Trash sits on the right, vertically centred on the row — only on upgraded rows. */}
                {upgrade && (
                  <button
                    type="button"
                    aria-label={`ยกเลิกการอัปเกรด ${label}`}
                    title="นำสินค้าอัปเกรดออก"
                    onClick={() => onRemoveUpgrade(key)}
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

      <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-ink">รายการอัปเกรดที่เลือก ({upgradeCount} รายการ)</h2>
          {upgradeCount > 0 && (
            <button
              type="button"
              onClick={onClearUpgrades}
              className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand hover:text-brand-dark"
            >
              <FiTrash2 size={12} aria-hidden="true" />
              ล้างทั้งหมด
            </button>
          )}
        </div>

        {upgradeCount === 0 ? (
          <p className="mt-2 text-xs text-slate-400">ยังไม่ได้เลือกชิ้นส่วนที่ต้องการอัปเกรด</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {specRows.map(({ key, label }) => {
              const upgrade = upgrades[key];
              if (!upgrade) return null;
              return (
                <li
                  key={key}
                  className="flex items-start justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5"
                >
                  <span className="min-w-0 flex-1 whitespace-normal break-words text-xs leading-snug text-ink">
                    <span className="font-semibold">{label}:</span> <span title={upgrade.name}>{splitProductName(upgrade.name).model}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`ยกเลิกการอัปเกรด ${label}`}
                    onClick={() => onRemoveUpgrade(key)}
                    className="mt-px shrink-0 text-slate-400 transition-colors hover:text-brand"
                  >
                    <FiX size={14} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {upgradeCount > 0 && (
          <div className="mt-3 flex flex-col gap-0.5 border-t border-slate-100 pt-2.5 text-xs">
            <div className="flex items-baseline justify-between">
              <span className="text-slate-500">ราคารวมชิ้นที่เลือก</span>
              <span className="text-sm font-bold text-ink">{formatTHB(picksTotal)}</span>
            </div>
            {budget !== null && (
              <div className="flex items-baseline justify-between">
                <span className="text-slate-500">งบประมาณ {formatTHB(budget)}</span>
                {picksTotal > budget ? (
                  <span className="font-semibold text-brand">เกินงบ {formatTHB(picksTotal - budget)}</span>
                ) : (
                  <span className="font-semibold text-emerald-600">เหลือ {formatTHB(budget - picksTotal)}</span>
                )}
              </div>
            )}
          </div>
        )}

        <div
          className={cn(
            'mt-3 flex items-start gap-2.5 rounded-lg border px-3 py-2.5',
            upgradeCount > 0
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-amber-200 bg-amber-50 text-amber-700',
          )}
        >
          {upgradeCount > 0 ? (
            <>
              <FiCheckCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">เลือกสินค้าแล้ว {upgradeCount} รายการ</p>
                <p className="text-xs text-emerald-700/80">สามารถวิเคราะห์และดูคำแนะนำได้เลย</p>
              </div>
            </>
          ) : (
            <>
              <FiAlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <p className="text-sm font-medium">เลือกสินค้าอย่างน้อย 1 รายการเพื่อดำเนินการต่อ</p>
            </>
          )}
        </div>

        <button
          type="button"
          disabled={upgradeCount === 0}
          onClick={onContinue}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          วิเคราะห์และดูคำแนะนำ →
        </button>

        <p className="mt-2.5 flex items-center justify-center gap-1 text-xs text-slate-400">
          <FiLock size={12} aria-hidden="true" />
          ปลอดภัย 100% ข้อมูลของคุณจะไม่ถูกเปิดเผย
        </p>
      </div>
    </div>
  );
}
