import type { IconType } from 'react-icons';
import { LuAlarmClock, LuRefreshCw, LuShieldCheck, LuTruck } from 'react-icons/lu';
import { cn } from '../../lib/cn';

export interface ServiceHighlight {
  id: string;
  title: string;
  description: string;
  icon: IconType;
}

// Cart-page copy only — the homepage strip keeps its own data in data/serviceBadges.ts.
export const cartServiceHighlights: ServiceHighlight[] = [
  { id: 'free-shipping', title: 'ส่งฟรีทั่วไทย', description: 'เมื่อซื้อครบ 5,000 บาทขึ้นไป', icon: LuTruck },
  { id: 'easy-return', title: 'เปลี่ยนคืนสินค้าง่าย', description: 'เปลี่ยนใหม่ได้ภายใน 7 วัน', icon: LuRefreshCw },
  { id: 'fast-service', title: 'รวดเร็วในการให้บริการ', description: 'ตอบด่วน ตอบไว ทุกช่องทาง', icon: LuAlarmClock },
  { id: 'secure-payment', title: 'ชำระเงินปลอดภัย', description: 'มั่นใจด้วยระบบออนไลน์มาตรฐาน', icon: LuShieldCheck },
];

interface CartServiceHighlightsProps {
  items?: ServiceHighlight[];
  className?: string;
}

/** "บริการของเรา" box under the order summary: a vertical list of icon + text rows that lift on hover. */
export function CartServiceHighlights({ items = cartServiceHighlights, className }: CartServiceHighlightsProps) {
  return (
    <section
      aria-labelledby="cart-services-heading"
      className={cn('rounded-2xl border border-[#F1F5F9] bg-white p-5 shadow-sm', className)}
    >
      <h2 id="cart-services-heading" className="mb-3 text-base font-bold text-[#18181B]">
        บริการของเรา
      </h2>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li
            key={item.id}
            className="group flex min-w-0 items-center gap-3.5 rounded-xl border border-transparent bg-white px-3 py-2.5 transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#F1F5F9] hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#DC2626] transition-all duration-300 ease-out group-hover:bg-[#DC2626] group-hover:text-white group-hover:shadow-[0_5px_14px_-4px_rgba(220,38,38,0.45)] motion-reduce:transition-none">
              <item.icon
                size={20}
                strokeWidth={2}
                className="transition-transform duration-300 ease-out group-hover:-rotate-3 group-hover:scale-105 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </span>
            <span className="flex min-w-0 flex-col text-left">
              <span className="text-sm font-semibold leading-snug text-[#18181B]">{item.title}</span>
              <span className="mt-0.5 text-xs leading-snug text-[#71717A]">{item.description}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
