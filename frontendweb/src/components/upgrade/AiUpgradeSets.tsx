import { useCallback, useEffect, useState } from 'react';
import { FiCheck, FiRefreshCw } from 'react-icons/fi';
import { Spinner } from '../ui/Spinner';
import { cn } from '../../lib/cn';
import { formatTHB } from '../../lib/format';
import { toApiError } from '../../api/apiError';
import { useRequireLogin } from '../../hooks/useRequireLogin';
import { cachedUpgradeSets, fetchUpgradeSets, type UpgradeSetsRequest } from '../../services/upgrade/upgradeSetsService';
import type { UpgradeComponentKey, UpgradeSelection, UpgradeSet, UpgradeSetsResult } from '../../types/upgrade';

interface AiUpgradeSetsProps {
  request: UpgradeSetsRequest;
  /** The step-2 picks right now — a set whose parts are all picked shows as "in use". */
  upgrades: UpgradeSelection;
  /** Replace the step-2 picks with this set's parts. */
  onApply: (set: UpgradeSet) => void;
}

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'failed'; message: string }
  | { status: 'succeeded'; result: UpgradeSetsResult };

/**
 * Step 2's "ชุดอัปเกรดที่ AI จัดให้": several ready-made sets from the shop's stock for the customer's
 * current PC, usage and budget (checked by the backend for compatibility and budget). Applying one
 * fills the step-2 picks; the customer can then change any part from the tabs below as usual.
 */
export function AiUpgradeSets({ request, upgrades, onApply }: AiUpgradeSetsProps) {
  // Nothing is asked until the customer presses the button; sets already fetched in this visit show straight away.
  const [state, setState] = useState<State>(() => {
    const hit = cachedUpgradeSets(request);
    return hit ? { status: 'succeeded', result: hit } : { status: 'idle' };
  });
  const requestKey = JSON.stringify(request);
  const requireLogin = useRequireLogin();

  const load = useCallback(
    (fresh: boolean) => {
      if (!requireLogin()) return;
      setState({ status: 'loading' });
      fetchUpgradeSets(request, { fresh })
        .then((result) => setState({ status: 'succeeded', result }))
        .catch((error) => setState({ status: 'failed', message: toApiError(error).message }));
    },
    // The request is rebuilt on every render; its content only changes in step 1.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [requestKey],
  );

  // Step 1 changed (new spec, budget or usage): drop the old sets and wait for the button again.
  useEffect(() => {
    const hit = cachedUpgradeSets(request);
    setState(hit ? { status: 'succeeded', result: hit } : { status: 'idle' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const isInUse = (set: UpgradeSet) =>
    set.items.every((item) => upgrades[item.category]?.productId === item.product.productId) &&
    Object.keys(upgrades).length === set.items.length;

  return (
    <div className="rounded-xl border border-slate-300 bg-white p-5 shadow-[0_4px_16px_rgba(15,23,42,0.08)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-ink">ชุดอัปเกรดแนะนำ</h2>
          <p className="mt-1 text-sm text-slate-500">
            จัดจากสินค้าในร้านตามสเปคเดิม การใช้งาน และงบของคุณ เลือกชุดแล้วยังเปลี่ยนแต่ละชิ้นเองได้จากด้านล่าง
          </p>
        </div>
        {(state.status === 'succeeded' || state.status === 'failed') && (
          <button
            type="button"
            onClick={() => load(true)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-ink"
          >
            <FiRefreshCw size={12} aria-hidden="true" />
            ขอชุดใหม่
          </button>
        )}
      </div>

      {state.status === 'idle' && (
        <div className="mt-5 flex flex-col items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
          <p className="text-sm text-slate-500">
            ให้ AI ช่วยจัดชุดอัปเกรดจากสินค้าในร้านให้ 3 แบบ ใช้เวลาประมาณ 1 นาที หรือจะเลือกชิ้นส่วนเองจากแท็บด้านล่างก็ได้
          </p>
          <button
            type="button"
            onClick={() => load(false)}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
          >
            ให้ AI จัดชุดสเปคให้
          </button>
        </div>
      )}

      {state.status === 'loading' && (
        <div className="mt-5 flex items-center justify-center gap-2.5 rounded-lg bg-slate-50 py-10 text-sm text-slate-500">
          <Spinner size={18} />
          กำลังจัดชุดอัปเกรดให้... ใช้เวลาประมาณ 1 นาที ระหว่างนี้เลือกชิ้นส่วนเองด้านล่างได้เลย
        </div>
      )}

      {state.status === 'failed' && (
        <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <p>จัดชุดอัปเกรดไม่สำเร็จ: {state.message}</p>
          <p className="mt-0.5 text-xs text-amber-700">เลือกชิ้นส่วนเองจากแท็บด้านล่างได้ตามปกติ หรือกด “ลองอีกครั้ง”</p>
          <button type="button" onClick={() => load(true)} className="mt-2 text-xs font-semibold text-brand hover:underline">
            ลองอีกครั้ง
          </button>
        </div>
      )}

      {state.status === 'succeeded' && state.result.sets.length === 0 && (
        <p className="mt-5 rounded-lg border border-dashed border-slate-200 bg-white py-8 text-center text-sm text-slate-400">
          ยังไม่มีชุดที่เข้ากับเครื่องและอยู่ในงบนี้ ลองเพิ่มงบ หรือเลือกชิ้นส่วนเองจากแท็บด้านล่าง
        </p>
      )}

      {state.status === 'succeeded' && state.result.sets.length > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {state.result.sets.map((set) => (
            <SetCard key={set.id} set={set} budget={state.result.budget} inUse={isInUse(set)} onApply={() => onApply(set)} />
          ))}
        </div>
      )}
    </div>
  );
}

function SetCard({ set, budget, inUse, onApply }: { set: UpgradeSet; budget: number | null; inUse: boolean; onApply: () => void }) {
  return (
    <div className={cn('flex flex-col rounded-lg border bg-white transition-colors', inUse ? 'border-ink' : 'border-slate-200')}>
      <div className="border-b border-slate-100 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[15px] font-semibold text-ink">{set.name}</h3>
          {inUse && (
            <span className="flex shrink-0 items-center gap-1 rounded-md bg-ink px-2 py-0.5 text-[11px] font-medium text-white">
              <FiCheck size={11} aria-hidden="true" /> ใช้อยู่
            </span>
          )}
        </div>
        {set.summary && <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{set.summary}</p>}
      </div>

      <ul className="flex flex-1 flex-col divide-y divide-slate-100 px-4">
        {set.items.map((item) => (
          <li key={item.category} className="flex gap-3 py-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-slate-100 bg-white p-1">
              {item.product.image ? (
                <img src={item.product.image} alt="" loading="lazy" className="h-full w-full object-contain" />
              ) : (
                <span className="text-[10px] text-slate-300">ไม่มีรูป</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-slate-400">{CATEGORY_LABELS[item.category]}</p>
              <p className="text-[13px] leading-snug text-ink">{item.product.name.replace(/\s+/g, ' ').trim()}</p>
              <p className="mt-0.5 text-[13px] font-semibold text-ink">{formatTHB(item.product.price)}</p>
              {item.reason && <p className="mt-1 text-[11px] leading-snug text-slate-500">{item.reason}</p>}
            </div>
          </li>
        ))}
      </ul>

      <div className="border-t border-slate-100 p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-slate-500">รวม {set.items.length} ชิ้น</span>
          <span className="text-lg font-semibold text-ink">{formatTHB(set.total)}</span>
        </div>
        {budget && <p className="text-right text-xs text-slate-400">เหลือจากงบ {formatTHB(budget - set.total)}</p>}
        <button
          type="button"
          onClick={onApply}
          disabled={inUse}
          className={cn(
            'mt-3 flex h-10 w-full items-center justify-center rounded-lg text-sm font-medium transition-colors',
            inUse ? 'cursor-default border border-slate-200 bg-slate-50 text-slate-500' : 'bg-brand text-white hover:bg-brand-dark',
          )}
        >
          {inUse ? 'เลือกชุดนี้แล้ว' : 'เลือกชุดนี้'}
        </button>
      </div>
    </div>
  );
}

const CATEGORY_LABELS: Record<UpgradeComponentKey, string> = {
  cpu: 'CPU', gpu: 'การ์ดจอ', motherboard: 'เมนบอร์ด', ram: 'แรม',
  storage: 'สตอเรจ', psu: 'พาวเวอร์ซัพพลาย', case: 'เคส', cooling: 'ชุดระบายความร้อน',
};
