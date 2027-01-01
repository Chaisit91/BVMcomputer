import { useState, type ReactNode } from 'react'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { FiAlertTriangle, FiCalendar, FiPercent, FiRefreshCw, FiSave, FiTag, FiUsers, FiX } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { DateTimeField } from '../ui/DateTimeField'
import { Toggle } from '../ui/Toggle'
import { couponDiscount } from '../../lib/couponStatus'
import { formatDateTime } from '../../lib/formatDate'
import { formResolver } from '../../lib/formResolver'
import { toLocalInput } from '../../lib/localDateTime'
import { couponFormSchema, type CouponFormValues } from '../../schemas/coupon.schema'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100'
const labelClass = 'mb-1.5 block text-sm font-medium text-gray-700'
const chipClass = 'rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-600 hover:border-rose-300 hover:text-rose-600'

const DAY = 24 * 60 * 60 * 1000
const endOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59)
const periods: { label: string; end: (start: Date) => Date }[] = [
  { label: '1 วัน', end: endOfDay },
  { label: '7 วัน', end: (start) => endOfDay(new Date(start.getTime() + 6 * DAY)) },
  { label: '30 วัน', end: (start) => endOfDay(new Date(start.getTime() + 29 * DAY)) },
  { label: 'ถึงสิ้นเดือน', end: (start) => endOfDay(new Date(start.getFullYear(), start.getMonth() + 1, 0)) },
]

// No 0/O or 1/I: customers type these by hand.
const randomCode = () => Array.from(crypto.getRandomValues(new Uint32Array(8)), (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('')
/** An empty number box: `fallback` instead of NaN. */
const numberOr = <T,>(fallback: T) => ({ setValueAs: (v: unknown) => (v === '' || v == null ? fallback : Number(v)) })
const baht = (n: number) => `฿${n.toLocaleString()}`

interface Props {
  initial?: CouponFormValues
  usedCount?: number
  submitLabel: string
  onSave: (values: CouponFormValues, changed: Partial<Record<keyof CouponFormValues, unknown>>) => Promise<unknown>
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="card space-y-4 p-6">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-800">
        <span className="text-rose-500">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

export function CouponForm({ initial, usedCount = 0, submitLabel, onSave }: Props) {
  const navigate = useNavigate()
  const [sample, setSample] = useState('5000')
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting, isSubmitted, dirtyFields },
  } = useForm<CouponFormValues>({
    resolver: formResolver(couponFormSchema),
    defaultValues: initial ?? {
      code: '',
      discountType: 'fixed',
      discountValue: undefined,
      minSubtotal: undefined,
      maxDiscount: null,
      usageLimit: null,
      perCustomerLimit: 1,
      startDate: toLocalInput(new Date().toISOString()),
      endDate: '',
      active: true,
    },
  })

  const values = watch()
  const percent = values.discountType === 'percent'
  const value = values.discountValue || 0
  const minSubtotal = values.minSubtotal || 0
  const subtotal = Number(sample) || 0
  const discount = couponDiscount({ ...values, discountValue: value, minSubtotal, maxDiscount: values.maxDiscount || null }, subtotal)
  const set = (key: 'startDate' | 'endDate' | 'code', next: string) => setValue(key, next, { shouldDirty: true, shouldValidate: isSubmitted })
  const error = (key: keyof CouponFormValues) => errors[key] && <p className="mt-1 text-xs text-red-500">{errors[key].message}</p>

  const onSubmit = handleSubmit(async (data) => {
    try {
      await onSave(data, dirtyFields)
      navigate('/manage/coupons')
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      // The one rule only the server can check.
      if (message?.includes('มีโค้ดนี้อยู่แล้ว')) setError('code', { message }, { shouldFocus: true })
      else setError('root', { message: message ?? 'บันทึกไม่สำเร็จ กรุณาลองใหม่' })
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <Section icon={<FiTag />} title="โค้ดที่ลูกค้าต้องกรอก">
          <div>
            <label htmlFor="coupon-code" className={labelClass}>
              โค้ดส่วนลด <span className="text-rose-500">*</span>
            </label>
            <div className="flex gap-2">
              <input
                id="coupon-code"
                autoComplete="off"
                maxLength={30}
                placeholder="เช่น SAVE100"
                className={`${inputClass} font-semibold tracking-wide`}
                {...register('code', { onChange: (e) => setValue('code', e.target.value.toUpperCase().replace(/\s/g, '')) })}
              />
              <button type="button" onClick={() => set('code', randomCode())} className="btn-secondary shrink-0">
                <FiRefreshCw size={14} />
                สุ่มโค้ด
              </button>
            </div>
            {error('code') || <p className="mt-1 text-xs text-gray-400">ตัวอักษรภาษาอังกฤษและตัวเลข ลูกค้าพิมพ์ตัวเล็กหรือตัวใหญ่ก็ใช้ได้</p>}
          </div>
        </Section>

        <Section icon={<FiPercent />} title="ส่วนลด">
          <div role="radiogroup" aria-label="ประเภทส่วนลด" className="grid grid-cols-2 gap-3">
            {([['fixed', 'ลดเป็นบาท', 'เช่น ลดทันที 100 บาท'], ['percent', 'ลดเป็นเปอร์เซ็นต์', 'เช่น ลด 10% ของยอดสินค้า']] as const).map(([key, title, hint]) => (
              <label key={key} className={`cursor-pointer rounded-xl border p-3 focus-within:ring-2 focus-within:ring-rose-200 ${values.discountType === key ? 'border-rose-400 bg-rose-50' : 'border-gray-200 hover:border-gray-300'}`}>
                <input type="radio" value={key} className="sr-only" {...register('discountType')} />
                <span className={`block text-sm font-semibold ${values.discountType === key ? 'text-rose-600' : 'text-gray-700'}`}>{title}</span>
                <span className="text-xs text-gray-400">{hint}</span>
              </label>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="coupon-value" className={labelClass}>
                {percent ? 'ลดกี่เปอร์เซ็นต์ (%)' : 'ลดกี่บาท (฿)'} <span className="text-rose-500">*</span>
              </label>
              <input id="coupon-value" type="number" min={0} step="any" placeholder={percent ? 'เช่น 10' : 'เช่น 100'} className={inputClass} {...register('discountValue', numberOr(undefined))} />
              {error('discountValue')}
            </div>
            {percent && (
              <div>
                <label htmlFor="coupon-max" className={labelClass}>ลดสูงสุดไม่เกิน (฿)</label>
                <input id="coupon-max" type="number" min={0} placeholder="ไม่จำกัด" className={inputClass} {...register('maxDiscount', numberOr(null))} />
                {error('maxDiscount')}
              </div>
            )}
            <div>
              <label htmlFor="coupon-min" className={labelClass}>ยอดซื้อขั้นต่ำ (฿)</label>
              <input id="coupon-min" type="number" min={0} placeholder="ไม่มีขั้นต่ำ" className={inputClass} {...register('minSubtotal', numberOr(0))} />
              {error('minSubtotal')}
            </div>
          </div>
          {!percent && value > 0 && minSubtotal <= value && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
              <FiAlertTriangle size={14} className="mt-0.5 shrink-0" />
              ยอดซื้อขั้นต่ำไม่เกินส่วนลด ลูกค้าที่ซื้อของราคาไม่เกิน {baht(value)} จะได้ของฟรี แนะนำให้ตั้งยอดขั้นต่ำสูงกว่านี้
            </p>
          )}
          {percent && value >= 30 && !values.maxDiscount && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
              <FiAlertTriangle size={14} className="mt-0.5 shrink-0" />
              ยังไม่ได้ตั้งส่วนลดสูงสุด ถ้าลูกค้าซื้อคอม 100,000 บาท จะลดถึง {baht(Math.floor(value * 1000))}
            </p>
          )}
        </Section>

        <Section icon={<FiCalendar />} title="ช่วงเวลาที่ใช้ได้">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="coupon-start" className={labelClass}>
                เริ่มใช้ได้ <span className="text-rose-500">*</span>
              </label>
              <DateTimeField id="coupon-start" value={values.startDate} onChange={(v) => set('startDate', v)} defaultTime={[0, 0]} invalid={Boolean(errors.startDate)} />
              {error('startDate')}
            </div>
            <div>
              <label htmlFor="coupon-end" className={labelClass}>
                ใช้ได้ถึง <span className="text-rose-500">*</span>
              </label>
              <DateTimeField id="coupon-end" value={values.endDate} onChange={(v) => set('endDate', v)} defaultTime={[23, 59]} invalid={Boolean(errors.endDate)} />
              {error('endDate')}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-400">ตั้งวันสิ้นสุดเร็ว ๆ</span>
            {periods.map(({ label, end }) => (
              <button key={label} type="button" className={chipClass} onClick={() => set('endDate', toLocalInput(end(values.startDate ? new Date(values.startDate) : new Date()).toISOString()))}>
                {label}
              </button>
            ))}
          </div>
        </Section>

        <Section icon={<FiUsers />} title="จำกัดการใช้">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="coupon-limit" className={labelClass}>ใช้ได้ทั้งหมด (ครั้ง)</label>
              <input id="coupon-limit" type="number" min={1} placeholder="ไม่จำกัด" className={inputClass} {...register('usageLimit', numberOr(null))} />
              {error('usageLimit') || <p className="mt-1 text-xs text-gray-400">{usedCount > 0 ? `ใช้ไปแล้ว ${usedCount.toLocaleString()} ครั้ง` : 'ครบจำนวนแล้วโค้ดจะใช้ไม่ได้เอง'}</p>}
            </div>
            <div>
              <label htmlFor="coupon-each" className={labelClass}>ลูกค้า 1 คนใช้ได้ (ครั้ง)</label>
              <input id="coupon-each" type="number" min={1} placeholder="ไม่จำกัด" className={inputClass} {...register('perCustomerLimit', numberOr(null))} />
              {error('perCustomerLimit') || <p className="mt-1 text-xs text-gray-400">คำสั่งซื้อที่ถูกยกเลิกจะคืนสิทธิ์ให้</p>}
            </div>
          </div>
        </Section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6">
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold text-gray-800">ลูกค้าจะได้รับ</h2>
          <div className="rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50 p-4 text-center">
            <p className="break-all text-lg font-bold tracking-wider text-rose-600">{values.code || 'โค้ดของคุณ'}</p>
            <p className="mt-1 text-2xl font-extrabold text-gray-900">ลด {percent ? `${value}%` : baht(value)}</p>
            <p className="mt-1 text-xs text-gray-500">
              {minSubtotal > 0 ? `เมื่อซื้อครบ ${baht(minSubtotal)}` : 'ไม่มียอดซื้อขั้นต่ำ'}
              {percent && values.maxDiscount ? ` ลดสูงสุด ${baht(values.maxDiscount)}` : ''}
            </p>
            <p className="mt-2 border-t border-dashed border-rose-200 pt-2 text-xs text-gray-500">
              {values.endDate ? `${formatDateTime(values.startDate)} ถึง ${formatDateTime(values.endDate)}` : 'ยังไม่ได้กำหนดวันสิ้นสุด'}
            </p>
          </div>

          <label htmlFor="coupon-sample" className="mb-1.5 mt-5 block text-xs font-medium text-gray-500">ลองคิดจากยอดสินค้า (฿)</label>
          <input id="coupon-sample" type="number" min={0} value={sample} onChange={(e) => setSample(e.target.value)} className={inputClass} />
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-gray-500">
              <dt>ส่วนลด</dt>
              <dd className="font-medium text-emerald-600">-{baht(discount)}</dd>
            </div>
            <div className="flex justify-between font-semibold text-gray-900">
              <dt>ลูกค้าจ่าย (ไม่รวมค่าส่ง)</dt>
              <dd>{baht(subtotal - discount)}</dd>
            </div>
          </dl>
          {subtotal > 0 && subtotal < minSubtotal && <p className="mt-2 text-xs text-amber-600">ยอดนี้ยังไม่ถึงขั้นต่ำ ใช้โค้ดไม่ได้</p>}
        </div>

        <div className="card space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-gray-800">{values.active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}</p>
              <p className="text-xs text-gray-400">{values.active ? 'ใช้ได้เมื่อถึงเวลาที่กำหนด' : 'ลูกค้าใช้โค้ดนี้ไม่ได้'}</p>
            </div>
            <Toggle checked={values.active} onChange={(next) => setValue('active', next, { shouldDirty: true })} />
          </div>
          {errors.root && <p role="alert" className="text-sm text-rose-500">{errors.root.message}</p>}
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button type="button" onClick={() => navigate('/manage/coupons')} className="btn-secondary">
              <FiX size={16} />
              ยกเลิก
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              <FiSave size={16} />
              {isSubmitting ? 'กำลังบันทึก...' : submitLabel}
            </button>
          </div>
        </div>
      </aside>
    </form>
  )
}
