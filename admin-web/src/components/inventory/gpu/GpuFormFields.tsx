import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import { MerchandisingFields } from '../MerchandisingFields'
import { ProductImageUpload } from '../ProductImageUpload'
import { ProductModelAssetUpload } from '../ProductModelAssetUpload'
import { SpecSheetFields } from '../SpecSheetFields'
import type { GpuFormValues } from '../../../schemas/gpu.schema'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-default disabled:text-gray-500'

const brandOptions = ['ASUS', 'GIGABYTE', 'MSI', 'SAPPHIRE', 'POWERCOLOR', 'GALAX', 'ZOTAC', 'EVGA', 'PALIT', 'INNO3D']
const seriesOptions = [
  'NVIDIA GeForce RTX 40 Series',
  'NVIDIA GeForce RTX 30 Series',
  'AMD Radeon RX 7000 Series',
  'AMD Radeon RX 6000 Series',
]
const modelOptions = [
  'RTX 4090', 'RTX 4080', 'RTX 4070 Ti Super', 'RTX 4070 Ti', 'RTX 4070', 'RTX 4060 Ti', 'RTX 4060', 'RTX 3060',
  'RX 7900 XTX', 'RX 7900 XT', 'RX 7800 XT', 'RX 7600',
]
const memorySizeOptions = ['24GB', '16GB', '12GB', '8GB']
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
  showSku?: boolean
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
  showSku = true,
}: GpuFormFieldsProps) {
  return (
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
        <h2 className="mb-4 text-sm font-semibold text-gray-800">ข้อมูลทั่วไป (General Info)</h2>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">ชื่อสินค้า (Product Name)</label>
            <input
              type="text"
              disabled={readOnly}
              placeholder="กรอกชื่อสินค้าการ์ดจอ เช่น ASUS ROG Strix RTX 4070..."
              className={inputClass}
              {...register('name')}
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            {showSku && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">รหัสสินค้า (Product ID/SKU)</label>
                <input type="text" disabled className={inputClass} {...register('sku')} />
                <p className="mt-1 text-xs text-gray-400">กำหนดโดยระบบ แก้ไขไม่ได้</p>
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ราคา (Price ฿)</label>
              <input type="number" disabled={readOnly} onFocus={(e) => e.target.select()} className={inputClass} {...register('sellingPrice', { valueAsNumber: true })} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">จำนวนคงเหลือ (Stock)</label>
              <input type="number" disabled={readOnly} onFocus={(e) => e.target.select()} className={inputClass} {...register('stock', { valueAsNumber: true })} />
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
        </div>
      </section>

      <MerchandisingFields register={register} readOnly={readOnly} />

      <section className="card p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-800">สเปคการ์ดจอ (GPU Specifications)</h2>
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
  )
}
