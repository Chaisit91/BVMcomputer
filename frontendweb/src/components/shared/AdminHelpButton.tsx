import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { useForm } from 'react-hook-form';
import { FiCheckCircle, FiUserCheck, FiX } from 'react-icons/fi';
import { getErrorMessage } from '../../api/apiError';
import { getProfile } from '../../api/accountApi';
import { createServiceRequest } from '../../api/orderHistoryApi';
import { useRequireLogin } from '../../hooks/useRequireLogin';
import { cn } from '../../lib/cn';
import { isValidThaiPhone } from '../../lib/validation';
import { FormField, SelectInput, TextInput } from '../ui/FormField';

const USAGES = ['เล่นเกม', 'ทำงาน', 'สตรีมมิ่ง', 'ตัดต่อ/กราฟิก', 'ใช้งานทั่วไป'];

const COPY = {
  build: {
    button: 'ให้แอดมินช่วยจัดสเปค',
    title: 'ให้แอดมินช่วยจัดสเปคคอม',
    parts: 'ชิ้นส่วนที่เลือกไว้แล้ว',
    noParts: 'ยังไม่ได้เลือกชิ้นส่วน ไม่เป็นไร แอดมินจะเลือกให้ตามงบและการใช้งาน',
    placeholder: 'เช่น อยากเล่นเกม 1440p ชอบเคสสีขาว มีจออยู่แล้ว',
  },
  upgrade: {
    button: 'ให้แอดมินช่วยอัปเกรด',
    title: 'ให้แอดมินช่วยอัปเกรดคอม',
    parts: 'สเปคเครื่องปัจจุบัน',
    noParts: 'ยังไม่ได้กรอกสเปคเครื่อง ส่งได้เลย แล้วเล่ารุ่นหรืออาการของเครื่องในช่องรายละเอียด',
    placeholder: 'เช่น เครื่องซื้อปี 2020 เล่นเกมแล้วกระตุก อยากเปลี่ยนการ์ดจอก่อน',
  },
} as const;

interface AdminHelpButtonProps {
  type: 'build' | 'upgrade';
  /** Parts already chosen on the page, sent along with the request. */
  parts: { slot: string; productId: string; name: string }[];
  defaultBudget?: string;
  defaultUsage?: string;
  className?: string;
}

interface FormValues {
  phone: string;
  usage: string;
  budget: string;
  notes: string;
}

/** Hands a build or an upgrade over to staff. The customer then follows it on "คำสั่งซื้อของฉัน". */
export function AdminHelpButton({ type, parts, defaultBudget = '', defaultUsage = '', className }: AdminHelpButtonProps) {
  const copy = COPY[type];
  const requireLogin = useRequireLogin();
  const [open, setOpen] = useState(false);
  const [sentReference, setSentReference] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>();

  useEffect(() => {
    if (!open) return;
    setSentReference(null);
    setSubmitError(null);
    reset({ phone: '', usage: USAGES.find((usage) => defaultUsage.startsWith(usage)) ?? '', budget: defaultBudget, notes: '' });
    let cancelled = false;
    getProfile()
      .then(({ profile }) => {
        if (!cancelled && profile.phone && !getValues('phone')) setValue('phone', profile.phone);
      })
      .catch(() => {
        // Only a convenience: the customer can type the number.
      });
    return () => {
      cancelled = true;
    };
    // Defaults are read once per opening, so typing is never overwritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    const contact = { phone: values.phone, usage: values.usage, budget: Number(values.budget), notes: values.notes };
    const bySlot = (key: 'productId' | 'name') => Object.fromEntries(parts.map((part) => [part.slot, part[key]]));
    try {
      const { reference } = await createServiceRequest(
        type === 'build' ? { type, ...contact, parts: bySlot('productId') } : { type, ...contact, currentParts: bySlot('name') },
      );
      setSentReference(reference);
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    }
  });

  return (
    <>
      <button
        type="button"
        onClick={() => requireLogin() && setOpen(true)}
        className={cn(
          'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-brand bg-white px-4 text-sm font-semibold text-brand transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20',
          className,
        )}
      >
        <FiUserCheck size={16} aria-hidden="true" />
        {copy.button}
      </button>

      <Dialog.Root open={open} onOpenChange={(next) => !isSubmitting && setOpen(next)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-[1px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[520px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl outline-none sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Dialog.Title className="text-lg font-bold text-ink">{sentReference ? 'ส่งคำขอเรียบร้อยแล้ว' : copy.title}</Dialog.Title>
                <Dialog.Description className="mt-0.5 text-sm text-slate-500">
                  {sentReference ? `เลขที่คำขอ #${sentReference}` : 'ทีมงานจะเลือกชิ้นส่วนและคิดราคาให้ ยังไม่ต้องชำระเงินตอนนี้'}
                </Dialog.Description>
              </div>
              <Dialog.Close aria-label="ปิด" disabled={isSubmitting} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-ink">
                <FiX size={18} aria-hidden="true" />
              </Dialog.Close>
            </div>

            {sentReference ? (
              <div className="mt-5 text-center">
                <FiCheckCircle size={48} className="mx-auto text-emerald-600" aria-hidden="true" />
                <p className="mt-3 text-sm text-[#2B3445]">ติดตามสถานะได้ที่หน้าคำสั่งซื้อของฉัน เมื่อทีมงานทำเสร็จจะมีปุ่มให้ชำระเงินที่หน้านั้น</p>
                <Link to="/account/orders" className="mt-5 inline-flex h-11 items-center rounded-xl bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-dark">
                  ดูสถานะคำขอ
                </Link>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-4">
                <FormField label="เบอร์โทรศัพท์ที่ติดต่อได้" required error={errors.phone?.message}>
                  <TextInput
                    type="tel"
                    placeholder="08X-XXX-XXXX"
                    invalid={Boolean(errors.phone)}
                    {...register('phone', { validate: (value) => isValidThaiPhone(value) || 'กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง' })}
                  />
                </FormField>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField label="ใช้งานหลักเพื่อ" required error={errors.usage?.message}>
                    <SelectInput invalid={Boolean(errors.usage)} {...register('usage', { required: 'กรุณาเลือกการใช้งานหลัก' })}>
                      <option value="">เลือกการใช้งาน</option>
                      {USAGES.map((usage) => (
                        <option key={usage}>{usage}</option>
                      ))}
                    </SelectInput>
                  </FormField>
                  <FormField label="งบประมาณ (บาท)" required error={errors.budget?.message}>
                    <TextInput
                      inputMode="numeric"
                      placeholder="เช่น 25000"
                      invalid={Boolean(errors.budget)}
                      {...register('budget', {
                        setValueAs: (value) => String(value ?? '').replace(/[,\s]/g, ''),
                        validate: (value) => (/^\d+$/.test(value) && Number(value) >= 500) || 'กรอกเป็นตัวเลข ไม่น้อยกว่า 500 บาท',
                      })}
                    />
                  </FormField>
                </div>
                <FormField label="รายละเอียดเพิ่มเติม" hint="(ไม่บังคับ)" error={errors.notes?.message}>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    placeholder={copy.placeholder}
                    className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand"
                    {...register('notes')}
                  />
                </FormField>

                <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm">
                  <p className="font-semibold text-ink">
                    {copy.parts}
                    {parts.length > 0 && ` (${parts.length} ชิ้น)`}
                  </p>
                  {parts.length > 0 ? (
                    <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">
                      {parts.map((part) => (
                        <li key={part.slot}>{part.name}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-slate-600">{copy.noParts}</p>
                  )}
                </div>

                {submitError && (
                  <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-600">
                    {submitError}
                  </p>
                )}
                <button type="submit" disabled={isSubmitting} className="h-11 rounded-xl bg-brand text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60">
                  {isSubmitting ? 'กำลังส่ง...' : 'ส่งคำขอให้แอดมิน'}
                </button>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
