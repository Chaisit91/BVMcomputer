import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { FiAlertCircle, FiXCircle } from 'react-icons/fi';
import { getErrorMessage } from '../../api/apiError';
import { cancelOrder, cancelServiceRequest } from '../../api/orderHistoryApi';
import { cn } from '../../lib/cn';
import { Spinner } from '../ui/Spinner';

interface CancelButtonProps {
  kind: 'order' | 'request';
  id: string;
  /** Shown in the confirmation so the customer can see exactly what they are cancelling. */
  reference: string;
  summary?: string;
  amount?: string;
  onCancelled: () => void;
  className?: string;
}

/** "ยกเลิกคำสั่งซื้อ" with a confirmation. Nothing changes until the customer confirms. */
export function CancelButton({ kind, id, reference, summary, amount, onCancelled, className }: CancelButtonProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noun = kind === 'order' ? 'คำสั่งซื้อ' : 'คำขอ';

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await (kind === 'order' ? cancelOrder(id) : cancelServiceRequest(id));
      setOpen(false);
      onCancelled();
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        setError(null);
        setOpen(next);
      }}
    >
      <Dialog.Trigger
        className={cn('inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-medium text-slate-500 underline-offset-4 transition-colors hover:text-brand hover:underline', className)}
      >
        ยกเลิก{noun}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 text-center shadow-xl outline-none">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-brand">
            <FiXCircle size={26} aria-hidden="true" />
          </span>
          <Dialog.Title className="mt-4 text-lg font-bold text-ink">ยืนยันยกเลิก{noun}นี้ใช่ไหม?</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-slate-500">
            {kind === 'order' ? 'ยกเลิกแล้วเปลี่ยนกลับไม่ได้ หากต้องการสินค้าต้องสั่งซื้อใหม่' : 'แอดมินจะหยุดจัดให้ หากเปลี่ยนใจต้องส่งคำขอใหม่'}
          </Dialog.Description>
          <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-left text-sm">
            <p className="break-all font-semibold text-ink">#{reference}</p>
            {summary && <p className="mt-0.5 line-clamp-2 text-slate-600">{summary}</p>}
            {amount && <p className="mt-1 font-bold text-brand">{amount}</p>}
          </div>
          {error && (
            <p role="alert" className="mt-3 flex items-center justify-center gap-1.5 text-sm text-brand">
              <FiAlertCircle size={15} className="shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
          <div className="mt-6 grid grid-cols-2 gap-2">
            {/* First in the DOM, so it takes focus: pressing Enter by accident keeps the order. */}
            <Dialog.Close
              disabled={busy}
              className="flex h-11 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-[#2B3445] transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              ไม่ยกเลิก
            </Dialog.Close>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={busy}
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-70"
            >
              {busy && <Spinner size={16} />}
              {busy ? 'กำลังยกเลิก...' : 'ยืนยันยกเลิก'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
