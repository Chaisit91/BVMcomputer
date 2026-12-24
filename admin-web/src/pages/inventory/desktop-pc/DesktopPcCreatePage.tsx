import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { FiPlus, FiSave, FiX } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { MerchandisingFields } from '../../../components/inventory/MerchandisingFields'
import { ProductImageUpload } from '../../../components/inventory/ProductImageUpload'
import { ProductModelAssetUpload } from '../../../components/inventory/ProductModelAssetUpload'
import { ProductPicker } from '../../../components/ui/ProductPicker'
import { desktopPcFormSchema, type DesktopPcFormValues } from '../../../schemas/desktopPc.schema'
import { createDesktopPc } from '../../../services/desktopPc.service'
import { uploadModelAssets } from '../../../services/productModelAsset.service'
import { uploadProductImages } from '../../../services/productImage.service'
import { COMPONENT_SLOTS, COMPONENT_SLOT_LABELS, COMPONENT_SLOT_TO_API_CATEGORY } from '../../../types/componentSlots'
import type { DesktopPcCategory } from '../../../types/desktopPc'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100'

const categoryOptions: { value: DesktopPcCategory; label: string }[] = [
  { value: 'desktop', label: 'เดสก์ท็อป พีซี' },
  { value: 'mini_pc', label: 'มินิพีซี' },
  { value: 'all_in_one', label: 'ออลอินวัน' },
  { value: 'ai_workstation', label: 'คอมพิวเตอร์ AI' },
  { value: 'ai_enterprise', label: 'คอมพิวเตอร์ AI สำหรับองค์กร' },
]

export function DesktopPcCreatePage() {
  const navigate = useNavigate()
  const [highlights, setHighlights] = useState<string[]>([])
  const [highlightInput, setHighlightInput] = useState('')
  const [stagedImages, setStagedImages] = useState<File[]>([])
  const [stagedModelAssets, setStagedModelAssets] = useState<File[]>([])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DesktopPcFormValues>({
    resolver: zodResolver(desktopPcFormSchema),
    defaultValues: {
      name: '',
      sku: '',
      specSummary: '',
      category: 'desktop',
      status: 'active',
      price: 0,
      stock: 0,
      description: '',
      os: '',
      warranty: '',
      usageType: '',
      badge: null,
      isRecommended: false,
      components: {
        cpu: '',
        gpu: '',
        motherboard: '',
        ram: '',
        storage: '',
        psu: '',
        case: '',
        cooling: '',
      },
    },
  })

  const addHighlight = () => {
    const value = highlightInput.trim()
    if (value && !highlights.includes(value)) {
      setHighlights((prev) => [...prev, value])
    }
    setHighlightInput('')
  }

  const onSubmit = async (values: DesktopPcFormValues) => {
    try {
      const created = await createDesktopPc({ ...values, highlights })
      if (stagedImages.length) await uploadProductImages(created.id, stagedImages)
      if (stagedModelAssets.length) await uploadModelAssets(created.id, stagedModelAssets)
      navigate('/inventory/desktop-pc')
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setError('root', { message: message ?? 'เพิ่มสินค้าไม่สำเร็จ กรุณาลองใหม่' })
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div>
          <h1 className="text-xl font-bold text-gray-900">เพิ่มสินค้าใหม่</h1>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <section className="card p-5">
              <h2 className="mb-4 text-sm font-semibold text-gray-800">ข้อมูลทั่วไป</h2>
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">ชื่อสินค้า *</label>
                  <input
                    type="text"
                    placeholder="เช่น Gaming Desktop G8"
                    className={inputClass}
                    {...register('name')}
                  />
                  {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">สเปกโดยย่อ *</label>
                  <input
                    type="text"
                    placeholder="เช่น Intel i7-14700K + RTX 5070 Ti"
                    className={inputClass}
                    {...register('specSummary')}
                  />
                  {errors.specSummary && <p className="mt-1 text-xs text-red-500">{errors.specSummary.message}</p>}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">หมวดหมู่ *</label>
                  <select className={inputClass} {...register('category')}>
                    {categoryOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">ราคา (฿) *</label>
                    <input type="number" className={inputClass} {...register('price', { valueAsNumber: true })} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">จำนวนสต็อก *</label>
                    <input type="number" className={inputClass} {...register('stock', { valueAsNumber: true })} />
                  </div>
                </div>
              </div>
            </section>

            <section className="card p-5">
              <h2 className="mb-4 text-sm font-semibold text-gray-800">รายละเอียดสินค้า</h2>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">คำอธิบายสินค้า</label>
              <textarea
                rows={4}
                placeholder="เขียนคำอธิบายสินค้า จุดเด่น การใช้งานที่เหมาะสม..."
                className={inputClass}
                {...register('description')}
              />

              <p className="mb-2 mt-4 text-sm font-medium text-gray-700">จุดเด่นสินค้า</p>
              <div className="mb-3 flex flex-wrap gap-2">
                {highlights.map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-xs font-medium text-rose-600"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => setHighlights((prev) => prev.filter((t) => t !== tag))}
                      className="text-rose-400 hover:text-rose-600"
                    >
                      <FiX size={12} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={highlightInput}
                  onChange={(event) => setHighlightInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      addHighlight()
                    }
                  }}
                  placeholder="พิมพ์จุดเด่นแล้วกด Enter"
                  className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400"
                />
                <button
                  type="button"
                  onClick={addHighlight}
                  className="flex items-center gap-1 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
                >
                  <FiPlus size={14} /> เพิ่มแท็ก
                </button>
              </div>
            </section>

            <section className="card p-5">
              <h2 className="mb-4 text-sm font-semibold text-gray-800">ส่วนประกอบ (เลือกจากสินค้าจริงในคลัง)</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {COMPONENT_SLOTS.map((slot) => (
                  <div key={slot}>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">{COMPONENT_SLOT_LABELS[slot]}</label>
                    <ProductPicker
                      category={COMPONENT_SLOT_TO_API_CATEGORY[slot]}
                      value={watch(`components.${slot}`)}
                      onChange={(productId) => setValue(`components.${slot}`, productId)}
                      className={inputClass}
                    />
                    {errors.components?.[slot] && (
                      <p className="mt-1 text-xs text-red-500">{errors.components[slot]?.message}</p>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">OS</label>
                  <input type="text" className={inputClass} {...register('os')} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">การรับประกัน</label>
                  <input type="text" className={inputClass} {...register('warranty')} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">ประเภทการใช้งาน (Usage Type)</label>
                  <input
                    type="text"
                    placeholder="เช่น Gaming, Creator, Office, Workstation, Budget"
                    className={inputClass}
                    {...register('usageType')}
                  />
                </div>
              </div>
            </section>

            <MerchandisingFields register={register} />
          </div>

          <div className="space-y-6">
            <ProductImageUpload stagedFiles={stagedImages} onStagedFilesChange={setStagedImages} />

            <ProductModelAssetUpload stagedFiles={stagedModelAssets} onStagedFilesChange={setStagedModelAssets} />

            <section className="card p-5">
              <h2 className="mb-4 text-sm font-semibold text-gray-800">สถานะสินค้า</h2>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">สถานะ</label>
              <select className={inputClass} {...register('status')}>
                <option value="active">กำลังขาย</option>
                <option value="inactive">ปิดการขาย</option>
                <option value="preorder">พรีออเดอร์</option>
                <option value="discontinued">เลิกขาย</option>
              </select>
              <p className="mt-1.5 text-xs text-gray-400">สต็อกน้อย/หมดสต็อก คำนวณอัตโนมัติจากจำนวนสต็อก ไม่ต้องตั้งเอง</p>
            </section>
          </div>
        </div>

        {errors.root && <p className="mt-4 text-sm text-rose-500">{errors.root.message}</p>}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/inventory/desktop-pc')}
            className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
          >
            <FiX size={16} />
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary"
          >
            <FiSave size={16} />
            {isSubmitting ? 'กำลังบันทึก...' : 'บันทึก'}
          </button>
        </div>
      </form>
    </main>
  )
}
