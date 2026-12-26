import { useEffect, useState } from 'react'
import { FiPlus } from 'react-icons/fi'
import type { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import { Toggle } from '../../ui/Toggle'
import { MerchandisingFields } from '../MerchandisingFields'
import { ProductImageUpload } from '../ProductImageUpload'
import { ProductModelAssetUpload } from '../ProductModelAssetUpload'
import { SpecSheetFields } from '../SpecSheetFields'
import { facetValues } from '../../../lib/catalogFilters'
import { getMotherboards } from '../../../services/motherboard.service'
import type { MotherboardFormValues } from '../../../schemas/motherboard.schema'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-default disabled:text-gray-500'

interface MotherboardFormFieldsProps {
  mode: 'create' | 'edit'
  readOnly?: boolean
  productId?: string
  stagedImages?: File[]
  onStagedImagesChange?: (files: File[]) => void
  stagedModelAssets?: File[]
  onStagedModelAssetsChange?: (files: File[]) => void
  register: UseFormRegister<MotherboardFormValues>
  errors: FieldErrors<MotherboardFormValues>
  watch: UseFormWatch<MotherboardFormValues>
  setValue: UseFormSetValue<MotherboardFormValues>
}

export function MotherboardFormFields({
  mode,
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
}: MotherboardFormFieldsProps) {
  // Grows on its own from real motherboard products already in the catalog,
  // instead of a hand-maintained list that goes stale.
  const [brandOptions, setBrandOptions] = useState<string[]>([])
  useEffect(() => {
    let alive = true
    getMotherboards().then((boards) => alive && setBrandOptions(facetValues(boards, (board) => board.brand)))
    return () => {
      alive = false
    }
  }, [])

  const stock = watch('stock') || 0
  const promoEnabled = watch('promoEnabled')
  const sellingPrice = watch('sellingPrice') || 0
  const promoPrice = watch('promoPrice') || 0
  const publishImmediately = watch('publishImmediately')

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
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ราคาขาย (Selling Price)</label>
              <input type="number" disabled={readOnly} onFocus={(e) => e.target.select()} className={inputClass} {...register('sellingPrice', { valueAsNumber: true })} />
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
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ราคาทุน (Cost Price)</label>
              <input type="number" disabled={readOnly} onFocus={(e) => e.target.select()} className={inputClass} {...register('costPrice', { valueAsNumber: true })} />
            </div>
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-gray-700">
                {mode === 'create' ? 'จำนวนเริ่มต้นในคลัง' : 'จำนวนคงเหลือในคลัง'}
              </label>
              {readOnly ? (
                <span className="text-sm font-medium text-gray-800">{stock}</span>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setValue('stock', Math.max(stock - 1, 0))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    onFocus={(e) => e.target.select()}
                    className="w-16 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-center text-sm text-gray-900 outline-none focus:border-rose-400"
                    {...register('stock', { valueAsNumber: true })}
                  />
                  <button
                    type="button"
                    onClick={() => setValue('stock', stock + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
                  >
                    +
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-gray-50 pt-4">
              <div>
                <p className="text-sm font-medium text-gray-700">สถานะเผยแพร่ทันที</p>
                <p className="text-xs text-gray-400">เปิดพร้อมสำหรับขายทันที</p>
              </div>
              <Toggle
                checked={publishImmediately}
                onChange={(value) => !readOnly && setValue('publishImmediately', value)}
              />
            </div>
          </div>
        </section>

        <MerchandisingFields register={register} readOnly={readOnly} />
      </div>

      <div className="space-y-6 xl:col-span-2">
        <section className="card p-5">
          <h2 className="mb-1 text-sm font-semibold text-gray-800">ข้อมูลสเปคทางเทคนิค (Specifications)</h2>
          <p className="mb-4 text-xs text-gray-400">กรอกข้อมูลเบื้องต้นของเมนบอร์ด กรุณากรอกให้ครบถ้วน</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SpecSheetFields
              category="motherboard"
              register={register}
              errors={errors}
              readOnly={readOnly}
              suggestions={{ brand: brandOptions }}
            />
          </div>
          {!readOnly && (
            <button
              type="button"
              className="mt-4 flex items-center gap-1 text-sm text-rose-500 hover:underline"
            >
              <FiPlus size={14} /> เพิ่มข้อมูลสเปค
            </button>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-gray-800">รายละเอียดสินค้า</h2>
          <label className="mb-1.5 block text-sm font-medium text-gray-700">รายละเอียดสินค้า (Description)</label>
          <textarea
            rows={4}
            disabled={readOnly}
            placeholder="กรอกจุดเด่น รายละเอียดการใช้งาน หรือข้อมูลเพิ่มเติมของเมนบอร์ด..."
            className={inputClass}
            {...register('description')}
          />
        </section>
      </div>
    </div>
  )
}
