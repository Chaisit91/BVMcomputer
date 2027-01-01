import * as Dialog from '@radix-ui/react-dialog';
import type { IconType } from 'react-icons';
import { FiAlertCircle, FiBox, FiCheck, FiList, FiRotateCcw, FiX, FiXCircle } from 'react-icons/fi';
import { formatTHB } from '../../lib/format';
import { buildShowroomUrl } from '../../pages/build/BuildShowroomPage';
import type { BuildCompatibility } from '../../services/build/compatibilityService';
import type { StepId } from '../../types/build';

export interface BuildCartPreviewItem {
  categoryId: StepId;
  categoryLabel: string;
  productId: string;
  icon: IconType;
  name: string;
  brand?: string;
  specLine: string;
  image?: string;
  unitPrice: number;
}

/** What the compatibility check says about the whole build. `off`: there is no check to wait for (mock mode). */
export type BuildVerdict =
  | { state: 'checking' | 'failed' | 'off' }
  | { state: 'done'; build: BuildCompatibility['build'] };

interface BuildCartPreviewModalProps {
  items: BuildCartPreviewItem[];
  onClose: () => void;
  onConfirm: () => void;
  /** Adding to the cart is in progress: the popup can't be closed and the buttons are locked. */
  busy?: boolean;
  /** Shown above the buttons when adding to the cart failed (selections are kept). */
  error?: string | null;
  verdict: BuildVerdict;
  /** Run a check that failed again. */
  onRetryCheck: () => void;
  /** Required categories with nothing picked. */
  missing: string[];
}

/** What stands between the customer and a working PC, above the list of parts. */
function BuildNotices({ verdict, onRetryCheck, missing }: Pick<BuildCartPreviewModalProps, 'verdict' | 'onRetryCheck' | 'missing'>) {
  const build = verdict.state === 'done' ? verdict.build : null;
  const problems = build?.issues.filter((issue) => issue.status === 'incompatible') ?? [];
  const warnings = build?.issues.filter((issue) => issue.status === 'warning') ?? [];
  const skipped = build?.skipped ?? [];
  return (
    <div className="mb-3 flex flex-col gap-2 text-sm empty:hidden">
      {verdict.state === 'failed' && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3.5 py-2.5 text-amber-800">
          <span>ตรวจความเข้ากันได้ไม่สำเร็จ จึงยังยืนยันชุดนี้ไม่ได้</span>
          <button type="button" onClick={onRetryCheck} className="flex items-center gap-1.5 font-semibold underline underline-offset-2">
            <FiRotateCcw size={14} aria-hidden="true" />
            ตรวจอีกครั้ง
          </button>
        </div>
      )}
      {problems.length > 0 && (
        <div role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-red-800">
          <p className="flex items-center gap-1.5 font-bold">
            <FiXCircle size={16} aria-hidden="true" className="shrink-0" />
            ชิ้นส่วนใช้ร่วมกันไม่ได้ ต้องแก้ก่อนจึงจะสั่งซื้อได้
          </p>
          <ul className="mt-1 flex flex-col gap-1">
            {problems.map((issue) => <li key={issue.id}>{issue.detail}{issue.fix && ` (แนะนำ: ${issue.fix})`}</li>)}
          </ul>
        </div>
      )}
      {(warnings.length > 0 || skipped.length > 0) && (
        <div className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-amber-800">
          <p className="flex items-center gap-1.5 font-bold">
            <FiAlertCircle size={16} aria-hidden="true" className="shrink-0" />
            ควรเช็กก่อนสั่งซื้อ
          </p>
          <ul className="mt-1 flex flex-col gap-1">
            {warnings.map((issue) => <li key={issue.id}>{issue.detail}</li>)}
            {skipped.map((check) => <li key={check.title + check.detail}>{check.title}: {check.detail}</li>)}
          </ul>
        </div>
      )}
      {missing.length > 0 && (
        <p className="rounded-lg bg-slate-100 px-3.5 py-2.5 text-slate-600">
          ยังไม่ได้เลือก {missing.join(', ')} ถ้ามีอยู่แล้วสั่งซื้อต่อได้เลย
        </p>
      )}
    </div>
  );
}

const VAT_RATE = 0.07;

/**
 * Confirmation popup for the Build PC page — opens when "สร้างชุดสเปคคอม" is clicked.
 * Single scroll region for the whole popup body (table header stays sticky within it);
 * read-only review (no remove/quantity editing); "ดูเครื่องแบบ 3D" opens the assembled PC in a
 * new tab (BuildShowroomPage). Once confirmed,
 * this is the only place that actually dispatches the items into the cart.
 */
export function BuildCartPreviewModal({ items, onClose, onConfirm, busy = false, error = null, verdict, onRetryCheck, missing }: BuildCartPreviewModalProps) {
  // A build known not to work, or not checked yet, can't be ordered from here.
  const blocked = verdict.state === 'checking' || verdict.state === 'failed'
    || (verdict.state === 'done' && verdict.build.issues.some((issue) => issue.status === 'incompatible'));
  const selected = Object.fromEntries(items.map((item) => [item.categoryId, item.productId])) as Partial<Record<StepId, string>>;

  const itemsTotal = items.reduce((sum, item) => sum + item.unitPrice, 0);
  // TODO(backend): no real promo/coupon engine yet — shown as ฿0 until one exists, rather
  // than fabricating a discount figure.
  const discount = 0;
  const netTotal = itemsTotal - discount;
  const beforeTax = netTotal / (1 + VAT_RATE);
  const vat = netTotal - beforeTax;

  return (
    // Rendered only while open (the page mounts it conditionally), so the Root is always open here.
    // Radix handles Esc / outside click (→ onClose), scroll lock and focus trapping.
    <Dialog.Root open onOpenChange={(open) => !open && !busy && onClose()}>
      <Dialog.Portal>
        {/* Content sits inside the Overlay so the flex centering + p-4 gutter stay the same as before. */}
        <Dialog.Overlay className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Dialog.Content
            aria-describedby={undefined}
            className="flex max-h-[85vh] w-full max-w-[880px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl outline-none"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <FiList size={19} className="text-ink" aria-hidden="true" />
                <Dialog.Title className="text-base font-bold text-ink">รายการ</Dialog.Title>
              </div>
              <Dialog.Close
                aria-label="ปิดหน้าต่าง"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-ink"
              >
                <FiX size={20} aria-hidden="true" />
              </Dialog.Close>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 py-4">
              {items.length === 0 ? (
                  <p className="py-16 text-center text-sm text-slate-400">ไม่มีสินค้าในรายการ</p>
                ) : (
                  <>
                    <BuildNotices verdict={verdict} onRetryCheck={onRetryCheck} missing={missing} />
                    <div>
                      <div className="sticky top-0 z-10 hidden rounded-lg bg-chrome px-4 py-3 text-xs font-semibold text-white sm:grid sm:grid-cols-[64px_1fr_70px_70px_110px] sm:items-center sm:gap-3">
                        <span>
                          สินค้า
                          <span className="block text-[11px] font-normal text-slate-400">Product</span>
                        </span>
                        <span>
                          รายละเอียด
                          <span className="block text-[11px] font-normal text-slate-400">Description</span>
                        </span>
                        <span className="text-center">
                          จำนวน
                          <span className="block text-[11px] font-normal text-slate-400">Quantity</span>
                        </span>
                        <span className="text-center">
                          ส่วนลด
                          <span className="block text-[11px] font-normal text-slate-400">Discount</span>
                        </span>
                        <span className="text-center">
                          ราคารวม
                          <span className="block text-[11px] font-normal text-slate-400">Total Amount</span>
                        </span>
                      </div>

                      <ul className="mt-2 flex flex-col gap-2">
                        {items.map((item) => {
                          const Icon = item.icon;
                          return (
                            <li
                              key={item.categoryId}
                              className="flex flex-col gap-2 rounded-md bg-slate-50 px-4 py-2.5 sm:grid sm:grid-cols-[64px_1fr_70px_70px_110px] sm:items-center sm:gap-3"
                            >
                              <div className="flex items-center gap-3 sm:contents">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white p-1">
                                  {item.image ? (
                                    <img src={item.image} alt={item.name} className="h-full w-full object-contain" />
                                  ) : (
                                    <Icon size={20} className="text-slate-300" aria-hidden="true" />
                                  )}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold text-brand">{item.categoryLabel}</p>
                                  <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
                                  <p className="truncate text-xs text-slate-400">{item.specLine}</p>
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-3 pl-[60px] sm:contents sm:pl-0">
                                <p className="text-sm font-medium text-ink sm:text-center">
                                  <span className="text-slate-400 sm:hidden">จำนวน </span>1
                                </p>
                                <p className="text-sm text-slate-300 sm:text-center">
                                  <span className="text-slate-400 sm:hidden">ส่วนลด </span>-
                                </p>
                                <p className="text-sm font-bold text-ink sm:text-center">{formatTHB(item.unitPrice)}</p>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    <div className="ml-auto mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 sm:w-80">
                      <h3 className="text-sm font-bold text-ink">สรุปคำสั่งซื้อ</h3>
                      <p className="text-xs text-slate-400">รายการทั้งหมด {items.length} รายการ</p>

                      <div className="mt-2.5 flex flex-col gap-1.5 text-sm">
                        <div className="flex items-center justify-between text-slate-500">
                          <span>ราคารวมสินค้า</span>
                          <span>{formatTHB(itemsTotal)}</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-500">
                          <span>ส่วนลด</span>
                          <span>{formatTHB(discount)}</span>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 text-slate-500">
                          <span>ราคาก่อนภาษี</span>
                          <span>{formatTHB(beforeTax)}</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-500">
                          <span>ภาษีมูลค่าเพิ่ม 7%</span>
                          <span>{formatTHB(vat)}</span>
                        </div>
                      </div>

                      <div className="mt-2.5 border-t border-slate-200 pt-2.5">
                        <p className="text-xs font-medium text-slate-500">จำนวนเงินรวมสุทธิ</p>
                        <p className="text-2xl font-extrabold text-brand">{formatTHB(netTotal)}</p>
                      </div>
                    </div>
                  </>
                )}
            </div>

            <div className="shrink-0 border-t border-slate-100 px-5 py-4">
              {error && (
                <p role="alert" className="mb-2.5 text-sm font-medium text-brand">
                  {error}
                </p>
              )}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => window.open(buildShowroomUrl(selected), '_blank', 'noopener')}
                  disabled={items.length === 0 || busy}
                  className="flex h-12 shrink-0 items-center sm:flex-1 justify-center gap-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-ink transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
                >
                  <FiBox size={17} aria-hidden="true" />
                  ดูเครื่องแบบ 3D
                </button>

                <button
                  type="button"
                  onClick={onConfirm}
                  disabled={items.length === 0 || busy || blocked}
                  className="flex h-12 shrink-0 items-center sm:flex-1 justify-center gap-2 rounded-lg bg-brand text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  <FiCheck size={18} aria-hidden="true" />
                  {verdict.state === 'checking' ? 'กำลังตรวจความเข้ากันได้...' : 'ยืนยันการสั่งซื้อ'}
                </button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

