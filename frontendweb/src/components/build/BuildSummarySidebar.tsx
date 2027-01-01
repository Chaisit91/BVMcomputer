import { useState } from 'react';
import type { IconType } from 'react-icons';
import { FiAlertCircle, FiCheck, FiCheckCircle, FiChevronRight, FiRotateCcw, FiShare2, FiTrash2, FiXCircle } from 'react-icons/fi';
import type { BuildCompatibility } from '../../services/build/compatibilityService';
import { formatTHB } from '../../lib/format';
import { cn } from '../../lib/cn';

export interface BuildSummaryRow {
  id: string;
  label: string;
  icon: IconType;
  required: boolean;
  selectedName: string | null;
  /** The category currently being browsed on the right. */
  active?: boolean;
  /** Photo of the chosen part, shown on its summary card; the category icon is the fallback. */
  imageUrl?: string | null;
  /** Product detail page of the chosen part. */
  href?: string;
  price: number;
}

interface BuildSummarySidebarProps {
  rows: BuildSummaryRow[];
  totalPrice: number;
  hasSelection: boolean;
  onEditStep: (stepId: string) => void;
  onRemoveStep: (stepId: string) => void;
  onAddAllToCart: () => void;
  onReset: () => void;
  /** The compatibility rules' verdict on the current picks; null when the check isn't available. */
  compatibility?: BuildCompatibility['build'] | null;
  compatibilityLoading?: boolean;
}

const verdicts = {
  pass: { text: 'ชิ้นส่วนที่เลือกเข้ากันได้', icon: FiCheckCircle, className: 'bg-emerald-50 text-emerald-700' },
  unknown: { text: 'ไม่พบข้อขัดแย้ง แต่บางข้อยังต้องยืนยัน', icon: FiAlertCircle, className: 'bg-amber-50 text-amber-700' },
  fail: { text: 'มีชิ้นส่วนที่ใช้ร่วมกันไม่ได้', icon: FiXCircle, className: 'bg-red-50 text-red-700' },
} as const;

/** Small photo on a summary card: the whole product (never cropped), the category icon if it won't load.
    No frame, box or background: the photo sits straight on the card. mix-blend-multiply drops the white
    background many product JPEGs carry, so no white rectangle shows on the grey card either. */
function SummaryThumb({ row }: { row: BuildSummaryRow }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(row.imageUrl) && !failed;
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden text-slate-400">
      {showImage ? (
        <img
          src={row.imageUrl ?? undefined}
          alt={row.selectedName ?? ''}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain mix-blend-multiply"
        />
      ) : (
        <row.icon size={20} aria-hidden="true" />
      )}
    </span>
  );
}

function CompatibilityPanel({ result, loading }: { result: BuildCompatibility['build']; loading: boolean }) {
  if (result.status === 'empty' && result.issues.length === 0) return null;
  const verdict = result.status === 'empty' || (result.status === 'pass' && result.skipped?.length) ? verdicts.unknown : verdicts[result.status];
  return (
    <div className={cn('rounded-xl border border-slate-200 bg-white p-4', loading && 'opacity-60')}>
      <h3 className="text-sm font-bold text-ink">ตรวจความเข้ากันได้</h3>
      <p className={cn('mt-2 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium', verdict.className)}>
        <verdict.icon size={16} aria-hidden="true" className="shrink-0" />
        {verdict.text}
      </p>
      {result.passedCount > 0 && <p className="mt-2 text-xs text-slate-500">ผ่านการตรวจ {result.passedCount} ข้อ</p>}
      {result.skipped && result.skipped.length > 0 && (
        <details className="mt-2 text-xs text-slate-500">
          <summary className="cursor-pointer text-amber-700">ยังไม่ได้ตรวจ {result.skipped.length} ข้อ เพราะไม่มีข้อมูลสเปค</summary>
          <ul className="mt-1 flex flex-col gap-1">
            {result.skipped.map((check) => (
              <li key={check.title + check.detail}>
                <span className="font-semibold">{check.title}</span> {check.detail}
              </li>
            ))}
          </ul>
        </details>
      )}
      {result.issues.length > 0 && (
        <ul className="mt-2 flex flex-col gap-2">
          {result.issues.map((issue) => (
            <li key={issue.id} className="text-xs">
              <p className={cn('font-semibold', issue.status === 'incompatible' ? 'text-red-600' : 'text-amber-700')}>{issue.title}</p>
              {issue.detail && <p className="text-slate-500">{issue.detail}</p>}
              {issue.fix && <p className="text-slate-400">แนะนำ: {issue.fix}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-snug text-slate-400">
        ตรวจจากข้อมูลสเปคที่มี ไม่แทนการประกอบจริง ข้อที่ “ต้องยืนยัน” สอบถามแอดมินได้
      </p>
    </div>
  );
}

const iconButton =
  'flex h-11 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40';

export function BuildSummarySidebar({
  rows,
  totalPrice,
  hasSelection,
  onEditStep,
  onRemoveStep,
  onAddAllToCart,
  onReset,
  compatibility,
  compatibilityLoading = false,
}: BuildSummarySidebarProps) {
  const [copied, setCopied] = useState(false);

  // No share-by-link backend exists yet, so "share" copies a plain-text summary of the picks.
  const handleShare = async () => {
    const lines = rows.filter((row) => row.selectedName).map((row) => row.label + ': ' + row.selectedName + ' (' + formatTHB(row.price) + ')');
    const text = ['สเปคคอมจาก BVM COMPUTER', ...lines, 'ราคารวมสุทธิ ' + formatTHB(totalPrice), window.location.href].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: nothing was shared, so say nothing */
    }
  };

  return (
    <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[292px]">
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <h2 className="text-base font-bold text-ink">สรุปสเปคของคุณ</h2>
          <span aria-label="ราคารวมสุทธิ" className="text-lg font-bold text-brand">{formatTHB(totalPrice)}</span>
        </div>

        {/* Eight categories; a chosen part opens right under its own category. The list takes its natural height: the page scrolls, never this box. */}
        <div className="flex flex-col gap-3 px-5 py-4">
          {rows.map((row) => {
            const picked = Boolean(row.selectedName);
            return (
              /* One container per category, three states told apart by background only (no movement, no scale):
                 - resting: flat grey
                 - open category (props.active, kept until another is opened): white + a soft grey glow centred on it (no offset), so it shows evenly on every side; while the pointer is on it the glow eases down to ~40% (never zero, so the edge stays readable; no border) over a slower 450ms ease-in-out, and eases back on leave
                 - hover on a grey row (CSS only, never changes which category is open): the grey softens a touch (row-hover, still
                   clearly grey, never white) and gains a soft centred glow, 450ms ease-in-out, then eases back to flat grey */
              <div
                key={row.id}
                data-active={row.active ? 'true' : undefined}
                className={cn(
                  'rounded-lg transition-[background-color,box-shadow] duration-[250ms] ease-out',
                  row.active
                    ? 'bg-white shadow-[0_0_16px_rgba(15,23,42,0.13),0_0_3px_rgba(15,23,42,0.07)] duration-[450ms] ease-in-out hover:shadow-[0_0_16px_rgba(15,23,42,0.052),0_0_3px_rgba(15,23,42,0.028)]'
                    : 'bg-row duration-[450ms] ease-in-out hover:bg-row-hover hover:shadow-[0_0_14px_rgba(15,23,42,0.1),0_0_3px_rgba(15,23,42,0.05)]',
                )}
              >
                <button
                  type="button"
                  onClick={() => onEditStep(row.id)}
                  aria-current={row.active ? 'step' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
                    // picked: a compact heading sitting right on top of its part; empty: the usual 42px row
                    picked ? 'px-3 pb-1.5 pt-2.5' : 'px-3.5 py-2.5',
                  )}
                >
                  {/* A picked category shows its name only (the card below carries the photo); an empty one keeps its icon. */}
                  {!picked && <row.icon size={22} className="shrink-0 text-slate-700" aria-hidden="true" />}
                  <span className={cn('truncate font-semibold text-ink', picked ? 'text-[13px] leading-[18px]' : 'text-sm leading-5')}>{row.label}</span>
                </button>

                {picked && (
                  <div className="mx-3 flex items-start gap-2.5 pb-2.5 pt-0.5">
                    <SummaryThumb key={row.imageUrl ?? 'icon'} row={row} />
                    <div className="min-w-0 flex-1">
                      <p title={row.selectedName ?? undefined} className="line-clamp-2 break-words text-[13px] font-medium leading-[18px] text-ink">{row.selectedName}</p>
                      <p className="mt-0.5 text-sm font-bold leading-5 text-brand">{formatTHB(row.price)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveStep(row.id)}
                      aria-label={'ลบ ' + row.selectedName + ' ออกจากสรุปสเปค'}
                      title="ลบสินค้า"
                      className="flex h-8 w-8 shrink-0 items-center justify-center self-center rounded-md text-brand transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                    >
                      <FiTrash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Nothing picked yet → no actions at all (greyed-out buttons only added noise). */}
        {hasSelection && (
          <div className="flex items-center gap-2 px-5 pb-4">
            <button
              type="button"
              onClick={onAddAllToCart}
              className="flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand text-[15px] font-semibold leading-none text-white transition-colors hover:bg-brand-dark"
            >
              <span>สร้างชุดสเปคคอม</span>
              <FiChevronRight size={18} aria-hidden="true" />
            </button>
            <button type="button" onClick={onReset} aria-label="รีเซ็ตสเปค" title="รีเซ็ตสเปค" className={iconButton}>
              <FiRotateCcw size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={handleShare} aria-label="แชร์สเปค" title={copied ? 'คัดลอกแล้ว' : 'แชร์สเปค'} className={iconButton}>
              {copied ? <FiCheck size={16} className="text-emerald-600" aria-hidden="true" /> : <FiShare2 size={16} aria-hidden="true" />}
            </button>
          </div>
        )}
      </div>
      {compatibility && <CompatibilityPanel result={compatibility} loading={compatibilityLoading} />}
    </aside>
  );
}
