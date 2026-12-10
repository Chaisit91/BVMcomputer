import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { FiSave, FiX } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { Toggle } from '../../../components/ui/Toggle'
import { couponFormSchema, type CouponFormValues } from '../../../schemas/coupon.schema'
import { createCoupon } from '../../../services/coupon.service'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100'

export function CouponCreatePage() {
  const navigate = useNavigate()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CouponFormValues>({
    resolver: zodResolver(couponFormSchema),
    defaultValues: {
      code: '',
      discountType: 'fixed',
      discountValue: 0,
      minSubtotal: 0,
      maxDiscount: null,
      startDate: '',
      endDate: '',
      active: true,
    },
  })

  const discountType = watch('discountType')
  const active = watch('active')

  const onSubmit = handleSubmit(async (values) => {
    await createCoupon(values)
    navigate('/manage/coupons')
  })

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-6 py-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">เพิ่มโค้ดส่วนลด</h1>
        <p className="text-sm text-gray-400">สร้างโค้ดส่วนลดใหม่สำหรับใช้ตอนลูกค้าเช็คเอาท์</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="card space-y-4 p-6">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700">
            โค้ดส่วนลด <span className="text-rose-500">*</span>
          </label>
          <input type="text" placeholder="เช่น SAVE100" className={inputClass} {...register('code')} />
          {errors.code && <p className="mt-1 text-xs text-red-500">{errors.code.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">ประเภทส่วนลด</label>
            <select className={inputClass} {...register('discountType')}>
              <option value="fixed">ลดเป็นจำนวนเงิน (฿)</option>
              <option value="percent">ลดเป็นเปอร์เซ็นต์ (%)</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              มูลค่าส่วนลด {discountType === 'percent' ? '(%)' : '(฿)'}
            </label>
            <input type="number" className={inputClass} {...register('discountValue', { valueAsNumber: true })} />
            {errors.discountValue && <p className="mt-1 text-xs text-red-500">{errors.discountValue.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">ยอดซื้อขั้นต่ำ (฿)</label>
            <input type="number" className={inputClass} {...register('minSubtotal', { valueAsNumber: true })} />
          </div>
          {discountType === 'percent' && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ส่วนลดสูงสุด (฿, ถ้ามี)</label>
              <input
                type="number"
                placeholder="ไม่จำกัด"
                className={inputClass}
                {...register('maxDiscount', { setValueAs: (v) => (v === '' ? null : Number(v)) })}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              วันเริ่มต้น <span className="text-rose-500">*</span>
            </label>
            <input type="date" className={inputClass} {...register('startDate')} />
            {errors.startDate && <p className="mt-1 text-xs text-red-500">{errors.startDate.message}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">วันสิ้นสุด</label>
            <input type="date" className={inputClass} {...register('endDate')} />
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-gray-50 pt-4">
          <Toggle checked={active} onChange={(value) => setValue('active', value)} />
          <span className="text-sm text-gray-600">{active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}</span>
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-4">
          <button type="button" onClick={() => navigate('/manage/coupons')} className="btn-secondary">
            <FiX size={16} />
            ยกเลิก
          </button>
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            <FiSave size={16} />
            {isSubmitting ? 'กำลังบันทึก...' : 'เพิ่มโค้ดส่วนลด'}
          </button>
        </div>
      </form>
    </main>
  )
}
