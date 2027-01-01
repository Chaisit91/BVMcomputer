import { useEffect, useState } from 'react'
import type { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import { Toggle } from '../../ui/Toggle'
import { MerchandisingFields } from '../MerchandisingFields'
import { ProductImageUpload } from '../ProductImageUpload'
import { ProductModelAssetUpload } from '../ProductModelAssetUpload'
import { SpecSheetFields } from '../SpecSheetFields'
import { facetValues } from '../../../lib/catalogFilters'
import { getGpus } from '../../../services/gpu.service'
import type { GpuFormValues } from '../../../schemas/gpu.schema'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-default disabled:text-gray-500'

const statusOptions: { value: GpuFormValues['status']; label: string }[] = [
  { value: 'active', label: 'พร้อมจำหน่าย' },
  { value: 'inactive', label: 'ปิดการขาย' },
  { value: 'preorder', label: 'ของหมดสั่งจอง' },
  { value: 'discontinued', label: 'เลิกจำหน่าย' },
]

interface GpuFormFieldsProps {
  readOnly?: boolean
  productId?: string
  stagedImages?: File[]
  onStagedImagesChange?: (files: File[]) => void
  stagedModelAssets?: File[]
  onStagedModelAssetsChange?: (files: File[]) => void
  register: UseFormRegister<GpuFormValues>
  errors: FieldErrors<GpuFormValues>
  watch: UseFormWatch<GpuFormValues>
  setValue: UseFormSetValue<GpuFormValues>
}

export function GpuFormFields({
  readOnly = false,
  productId,
  stagedImages,
  onStagedImagesChange,
  stagedModelAssets,
  onStagedModelAssetsChange,
  register,
  errors,
  watch,
  setValue,
}: GpuFormFieldsProps) {
  const promoEnabled = watch('promoEnabled')
  const sellingPrice = watch('sellingPrice') || 0
  const promoPrice = watch('promoPrice') || 0

  // Suggestions grow on their own from real GPU products already in the
  // catalog, instead of a hand-maintained list that goes stale.
  const [brandOptions, setBrandOptions] = useState<string[]>([])
  const [seriesOptions, setSeriesOptions] = useState<string[]>([])
  const [modelOptions, setModelOptions] = useState<string[]>([])
  const [memorySizeOptions, setMemorySizeOptions] = useState<string[]>([])
  useEffect(() => {
    let alive = true
    getGpus().then((gpus) => {
      if (!alive) return
      setBrandOptions(facetValues(gpus, (gpu) => gpu.brand))
      setSeriesOptions(facetValues(gpus, (gpu) => gpu.series))
      setModelOptions(facetValues(gpus, (gpu) => gpu.model))
      setMemorySizeOptions(facetValues(gpus, (gpu) => gpu.memorySize))
    })
    return () => {
      alive = false
    }
  }, [])

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="space-y-6">
        <ProductImageUpload
          productId={productId}
          readOnly={readOnly}
          stagedFiles={stagedImages}
          onStagedFilesChange={onStagedImagesChange}
        />

        <ProductModelAssetUpload
          productId={productId}
          readOnly={readOnly}
          stagedFiles={stagedModelAssets}
          onStagedFilesChange={onStagedModelAssetsChange}
        />

        <section className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-gray-800">ราคาสินค้าและสต็อก</h2>
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ราคา (Price ฿)</label>
              <input
                type="number"
                disabled={readOnly}
                onFocus={(e) => e.target.select()}
                className={inputClass}
                {...register('sellingPrice', { valueAsNumber: true })}
              />
              {errors.sellingPrice && <p className="mt-1 text-xs text-red-500">{errors.sellingPrice.message}</p>}
            </div>
            <div className="flex items-center justify-between border-t border-gray-50 pt-4">
              <div>
                <p className="text-sm font-medium text-gray-700">เปิดใช้ราคาโปรโมชัน</p>
                <p className="text-xs text-gray-400">กำหนดราคาพิเศษชั่วคราวแทนราคาขายปกติ</p>
              </div>
              <Toggle checked={promoEnabled} onChange={(value) => !readOnly && setValue('promoEnabled', value)} />
            </div>
            {promoEnabled && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">ราคาโปรโมชัน (Promo Price)</label>
                <input
                  type="number"
                  disabled={readOnly}
                  onFocus={(e) => e.target.select()}
                  className={inputClass}
                  {...register('promoPrice', { valueAsNumber: true })}
                />
                {errors.promoPrice && <p className="mt-1 text-xs text-red-500">{errors.promoPrice.message}</p>}
                {promoPrice > 0 && promoPrice < sellingPrice && (
                  <p className="mt-1 text-xs text-emerald-600">ส่วนลด ฿{(sellingPrice - promoPrice).toLocaleString()}</p>
                )}
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">จำนวนคงเหลือ (Stock)</label>
              <input
                type="number"
                disabled={readOnly}
                onFocus={(e) => e.target.select()}
                className={inputClass}
                {...register('stock', { valueAsNumber: true })}
              />
              {errors.stock && <p className="mt-1 text-xs text-red-500">{errors.stock.message}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">สถานะ (Status)</label>
              <select disabled={readOnly} className={inputClass} {...register('status')}>
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <MerchandisingFields register={register} readOnly={readOnly} />
      </div>

      <div className="space-y-6 xl:col-span-2">
        <section className="card p-5">
          <h2 className="mb-1 text-sm font-semibold text-gray-800">สเปคการ์ดจอ (GPU Specifications)</h2>
          <p className="mb-4 text-xs text-gray-400">กรอกข้อมูลเบื้องต้นของการ์ดจอ กรุณากรอกให้ครบถ้วน</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SpecSheetFields
              category="gpu"
              register={register}
              errors={errors}
              readOnly={readOnly}
              suggestions={{ brand: brandOptions, series: seriesOptions, model: modelOptions, memorySize: memorySizeOptions }}
            />
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-gray-800">รายละเอียดเพิ่มเติม (Additional Details)</h2>
          <label className="mb-1.5 block text-sm font-medium text-gray-700">คำอธิบาย (Description)</label>
          <textarea
            rows={4}
            disabled={readOnly}
            placeholder="กรอกจุดเด่น รายละเอียดการประกอบสินค้า หรือข้อมูลความสามารถเพิ่มเติม..."
            className={inputClass}
            {...register('description')}
          />
        </section>
      </div>
    </div>
  )
}
