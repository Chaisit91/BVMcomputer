import { Link } from 'react-router-dom';
import { FiCalendar, FiCheck } from 'react-icons/fi';
import { cn } from '../../lib/cn';
import { CancelButton } from './CancelButton';
import { formatBaht, formatOrderDateTime } from './orderFormat';
import { OrderThumbnail } from './OrderThumbnail';
import type { ServiceRequest, ServiceRequestItem, ServiceRequestStatus } from '../../types/api';

const TYPE_LABELS: Record<ServiceRequest['type'], string> = { build: 'จัดสเปคคอม', upgrade: 'อัปเกรดคอม' };

const SLOT_LABELS: Record<string, string> = {
  cpu: 'ซีพียู',
  gpu: 'การ์ดจอ',
  motherboard: 'เมนบอร์ด',
  ram: 'แรม',
  storage: 'SSD/ฮาร์ดดิสก์',
  psu: 'พาวเวอร์ซัพพลาย',
  case: 'เคส',
  cooling: 'ชุดระบายความร้อน',
};
const SLOT_ORDER = Object.keys(SLOT_LABELS);

const STATUS: Record<ServiceRequestStatus, { label: string; className: string; message: string }> = {
  pending: { label: 'รอแอดมินรับเรื่อง', className: 'bg-amber-50 text-amber-700', message: 'ทีมงานได้รับคำขอแล้ว ยังไม่ต้องชำระเงิน' },
  in_progress: { label: 'แอดมินกำลังจัดให้', className: 'bg-blue-50 text-blue-600', message: 'ทีมงานกำลังเลือกชิ้นส่วนและคิดราคาให้ ยังไม่ต้องชำระเงิน' },
  done: { label: 'กำลังออกคำสั่งซื้อ', className: 'bg-emerald-50 text-emerald-700', message: 'แอดมินจัดให้เสร็จแล้ว เมื่อออกคำสั่งซื้อ รายการนี้จะย้ายไปที่คำสั่งซื้อด้านบนพร้อมปุ่มชำระเงิน' },
  cancelled: { label: 'ยกเลิกแล้ว', className: 'bg-slate-100 text-slate-600', message: 'คำขอนี้ถูกยกเลิกแล้ว หากมีข้อสงสัยติดต่อแอดมินผ่านแชท' },
};

const STEPS = ['ส่งคำขอ', 'แอดมินจัดให้', 'ออกคำสั่งซื้อให้ชำระเงิน'];

/** A build or upgrade staff are still working on. Once it becomes an order it is shown as an OrderCard instead. */
export function ServiceRequestCard({ request, onCancelled }: { request: ServiceRequest; onCancelled: () => void }) {
  const badge = STATUS[request.status];
  const items = [...request.items].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
  const current = request.status === 'done' ? 2 : 1;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-bold text-brand">{TYPE_LABELS[request.type]}</h3>
          <p className="mt-0.5 break-all text-sm font-semibold text-ink">#{request.reference}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <FiCalendar size={14} className="shrink-0 text-[#7D879C]" aria-hidden="true" />
            {formatOrderDateTime(request.createdAt)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className={cn('whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold', badge.className)}>{badge.label}</span>
          {request.total > 0 && <p className="text-lg font-bold text-brand">{formatBaht(request.total)}</p>}
        </div>
      </div>

      {request.status !== 'cancelled' && (
        <ol className="mt-5 mx-auto grid max-w-2xl grid-cols-3" aria-label="ขั้นตอนการดำเนินการ">
          {STEPS.map((label, index) => {
            const done = index < current;
            const active = index === current;
            return (
              <li key={label} className="relative flex flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
                {index > 0 && <span className={cn('absolute right-1/2 top-3 h-0.5 w-full', done || active ? 'bg-brand' : 'bg-slate-200')} aria-hidden="true" />}
                <span
                  className={cn(
                    'relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-white',
                    done ? 'border-brand bg-brand' : active ? 'border-brand bg-white ring-4 ring-red-100' : 'border-slate-300 bg-white',
                  )}
                >
                  {done && <FiCheck size={13} strokeWidth={3} aria-hidden="true" />}
                </span>
                <p className={cn('mt-1.5 text-xs font-semibold', done || active ? 'text-ink' : 'text-slate-400')}>{label}</p>
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-[#2B3445]">{badge.message}</p>

      <div className="mt-4 border-t border-slate-100 pt-3">
        {request.request && (
          <div className="mb-3">
            <p className="text-sm font-semibold text-[#2B3445]">สิ่งที่คุณขอ</p>
            <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{request.request}</p>
          </div>
        )}
        {items.length > 0 ? (
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-[#2B3445] hover:text-brand">ดูรายการชิ้นส่วน ({items.length} รายการ)</summary>
            <ul className="mt-2 divide-y divide-slate-100">
              {items.map((item) => (
                <PartRow key={item.slot} item={item} />
              ))}
            </ul>
          </details>
        ) : (
          <div>
            <p className="text-sm font-semibold text-[#2B3445]">รายการชิ้นส่วน</p>
            <p className="mt-1 text-sm text-slate-500">
              {request.status === 'cancelled' ? 'ไม่มีชิ้นส่วนในคำขอนี้' : 'ยังไม่มี เพราะตอนส่งคำขอไม่ได้เลือกชิ้นส่วนไว้ เมื่อแอดมินเลือกให้แล้วจะแสดงที่นี่'}
            </p>
          </div>
        )}
      </div>

      {request.status !== 'cancelled' && (
        <div className="mt-3 flex justify-end">
          <CancelButton
            kind="request"
            id={request.id}
            reference={request.reference}
            summary={TYPE_LABELS[request.type]}
            amount={request.total > 0 ? formatBaht(request.total) : undefined}
            onCancelled={onCancelled}
          />
        </div>
      )}
    </article>
  );
}

function PartRow({ item }: { item: ServiceRequestItem }) {
  const { product } = item;
  return (
    <li className="flex items-center gap-3 py-2.5 text-sm">
      {product && <OrderThumbnail src={product.imageUrl} alt="" className="h-12 w-12" />}
      <div className="min-w-0 flex-1">
        <p className="text-xs text-slate-500">{SLOT_LABELS[item.slot] ?? item.slot}</p>
        {item.oldItem && <p className="text-[#2B3445]">{product ? `ของเดิม: ${item.oldItem}` : item.oldItem}</p>}
        {product &&
          (product.categorySlug ? (
            <Link to={`/product/${product.categorySlug}/${product.id}`} className="font-semibold text-ink hover:text-brand">
              {product.name}
            </Link>
          ) : (
            <p className="font-semibold text-ink">{product.name}</p>
          ))}
      </div>
      {product && <p className="shrink-0 font-semibold text-ink">{formatBaht(product.price)}</p>}
      {!product && item.wantsUpgrade && <span className="shrink-0 text-xs font-semibold text-brand">ต้องการอัปเกรด</span>}
    </li>
  );
}
