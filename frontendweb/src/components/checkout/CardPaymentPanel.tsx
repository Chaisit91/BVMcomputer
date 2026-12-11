import { FiAlertCircle, FiCheck, FiInfo, FiPlus, FiRefreshCw } from 'react-icons/fi';
import { cn } from '../../lib/cn';
import { CardBrandLogo } from '../account/CardBrandLogo';
import { Skeleton } from '../ui/Skeleton';
import type { AccountDataSource, PaymentMethod, RequestStatus } from '../../types/api';

interface CardPaymentPanelProps {
  isAuthenticated: boolean;
  /** The signed-in customer's saved cards, from the account's own payment-method store. */
  cards: PaymentMethod[];
  status: RequestStatus;
  error: string | null;
  /** 'demo' = cards are kept in this browser only (no backend / gateway yet). */
  source: AccountDataSource | null;
  onRetry: () => void;
  selectedCardId: string | null;
  onSelectCard: (id: string) => void;
  /** Opens the add-card modal (rendered by the page, outside the checkout <form>). */
  onAddCard: () => void;
  /** Set after a submit attempt with "บัตรเครดิต / เดบิต" chosen but no card. */
  missing: boolean;
  /** Checkout step 2: show only the card chosen in step 1, not clickable, no "+ เพิ่มบัตรใหม่". */
  readOnly?: boolean;
}

/** The inside of a card tile (badge, check, brand, masked number, holder) — shared by the selectable and read-only tiles. */
function CardTileContent({ card, checked, showCheck = true }: { card: PaymentMethod; checked: boolean; showCheck?: boolean }) {
  return (
    <>
      <span className="flex min-h-[20px] items-center justify-between gap-2">
        {card.isDefault ? (
          <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">บัตรหลัก</span>
        ) : (
          <span />
        )}
        {showCheck && <span
          aria-hidden="true"
          className={cn(
            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors',
            checked ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-transparent',
          )}
        >
          <FiCheck size={12} strokeWidth={3} />
        </span>}
      </span>
      <span className="flex items-center gap-3">
        <CardBrandLogo brand={card.brand} className="h-9 w-[56px]" />
        <span className="min-w-0">
          <span className="block font-semibold tracking-wider text-ink">•••• •••• •••• {card.last4}</span>
          <span className="block truncate text-xs uppercase text-[#596579]">{card.holderName}</span>
        </span>
      </span>
    </>
  );
}

const tileClass = 'relative flex min-h-[104px] flex-col justify-center gap-2 rounded-xl border bg-white px-4 py-3 text-left';

/**
 * Body of the expanded "บัตรเครดิต / เดบิต" option: the customer's saved cards to choose from, or an
 * empty state with "+ เพิ่มบัตรเครดิตใหม่". Only safe display fields are ever shown (brand, last 4, name).
 */
export function CardPaymentPanel({
  isAuthenticated,
  cards,
  status,
  error,
  source,
  onRetry,
  selectedCardId,
  onSelectCard,
  onAddCard,
  missing,
  readOnly = false,
}: CardPaymentPanelProps) {
  const renderBody = () => {
    if (readOnly) {
      const card = cards.find((c) => c.id === selectedCardId);
      // Step 1 won't move on without a card, so this only shows if the card vanished meanwhile.
      if (!card) return <p className="text-sm text-[#7D879C]">ไม่พบบัตรที่เลือก กรุณากลับไปขั้นตอนตรวจสอบคำสั่งซื้อ</p>;
      return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Read-only: light-grey border, no selection check — nothing here can be changed. */}
          <div className={cn(tileClass, 'border-slate-200')} aria-label={`บัตรที่ใช้ชำระเงิน ลงท้าย ${card.last4}`}>
            <CardTileContent card={card} checked showCheck={false} />
          </div>
        </div>
      );
    }
    // Saved cards belong to an account — a guest gets a pointer to sign in instead of an add button.
    if (!isAuthenticated) {
      return (
        <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#596579]">
          <FiInfo size={16} className="mt-0.5 shrink-0 text-[#7D879C]" aria-hidden="true" />
          เข้าสู่ระบบก่อน เพื่อเพิ่มหรือเลือกบัตรเครดิตที่บันทึกไว้ในบัญชีของคุณ
        </p>
      );
    }
    if (cards.length === 0 && (status === 'idle' || status === 'loading')) {
      return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-busy="true">
          <Skeleton className="h-[104px] rounded-xl" />
          <Skeleton className="h-[104px] rounded-xl" />
        </div>
      );
    }
    if (cards.length === 0 && status === 'failed') {
      return (
        <div className="flex flex-col items-start gap-2 text-sm">
          <p role="alert" className="flex items-center gap-1.5 text-red-500">
            <FiAlertCircle size={14} className="shrink-0" aria-hidden="true" />
            {error ?? 'โหลดบัตรที่บันทึกไว้ไม่สำเร็จ'}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#2B3445] hover:border-brand/40 hover:text-brand"
          >
            <FiRefreshCw size={13} aria-hidden="true" />
            ลองใหม่
          </button>
        </div>
      );
    }
    if (cards.length === 0) {
      return (
        <div className="mx-auto flex max-w-sm flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-5 py-5 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-brand">
            <FiPlus size={20} aria-hidden="true" />
          </span>
          <p className="mt-2 text-sm font-semibold text-ink">ยังไม่มีบัตรเครดิตที่บันทึกไว้</p>
          <p className="mt-0.5 text-xs text-[#596579]">เพิ่มบัตรเพื่อใช้ชำระเงิน</p>
          <button
            type="button"
            onClick={onAddCard}
            className="mt-3 flex h-10 items-center justify-center gap-1.5 rounded-xl border border-brand bg-white px-5 text-sm font-semibold text-brand transition-colors hover:bg-red-50"
          >
            <FiPlus size={16} aria-hidden="true" />
            เพิ่มบัตรเครดิตใหม่
          </button>
        </div>
      );
    }
    return (
      <div role="radiogroup" aria-label="เลือกบัตรเครดิตของคุณ" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {cards.map((card) => {
          const checked = card.id === selectedCardId;
          return (
            <button
              key={card.id}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={`บัตรลงท้าย ${card.last4} ${card.holderName}${card.isDefault ? ' (บัตรหลัก)' : ''}`}
              onClick={() => onSelectCard(card.id)}
              className={cn(
                tileClass,
                'outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-brand/40',
                checked ? 'border-brand ring-1 ring-brand' : 'border-slate-200 hover:border-slate-500',
              )}
            >
              <CardTileContent card={card} checked={checked} />
            </button>
          );
        })}

        <button
          type="button"
          onClick={onAddCard}
          className="flex min-h-[104px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-[#2B3445] transition-colors hover:border-brand hover:text-brand"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-current">
            <FiPlus size={16} aria-hidden="true" />
          </span>
          เพิ่มบัตรใหม่
        </button>
      </div>
    );
  };

  return (
    <div className="px-3.5 pb-4 pt-1">
      <p className="mb-2.5 text-sm font-semibold text-ink">{readOnly ? 'บัตรที่ใช้ชำระเงิน' : 'เลือกบัตรเครดิตของคุณ'}</p>
      {renderBody()}
      {isAuthenticated && source === 'demo' && (
        <p className="mt-2.5 text-[11px] text-[#7D879C]">
          โหมดทดสอบ: บัตรถูกเก็บไว้ในเบราว์เซอร์นี้เท่านั้น (เฉพาะ 4 หลักท้าย) ยังไม่ได้เชื่อมต่อระบบชำระเงินจริง
        </p>
      )}
      {missing && (
        <p role="alert" className="mt-2.5 flex items-center gap-1.5 text-xs text-red-500">
          <FiAlertCircle size={13} className="shrink-0" aria-hidden="true" />
          กรุณาเลือกหรือเพิ่มบัตรเครดิตก่อนยืนยันการสั่งซื้อ
        </p>
      )}
    </div>
  );
}
