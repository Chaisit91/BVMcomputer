import { useState } from 'react'
import { formResolver } from '../../../lib/formResolver'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { FiSave, FiX } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { LiquidCoolerFormFields } from '../../../components/inventory/liquid-cooler/LiquidCoolerFormFields'
import { liquidCoolerFormSchema, type LiquidCoolerFormValues } from '../../../schemas/liquid-cooler.schema'
import { createLiquidCooler } from '../../../services/liquid-cooler.service'
import { uploadModelAssets } from '../../../services/productModelAsset.service'
import { uploadProductImages } from '../../../services/productImage.service'

export function LiquidCoolerCreatePage() {
  const navigate = useNavigate()
  const [stagedImages, setStagedImages] = useState<File[]>([])
  const [stagedModelAssets, setStagedModelAssets] = useState<File[]>([])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LiquidCoolerFormValues>({
    resolver: formResolver(liquidCoolerFormSchema),
    defaultValues: {
      sku: '',
      name: '',
      brand: '',
      sellingPrice: 0,
      promoEnabled: false,
      promoPrice: 0,
      costPrice: null,
      stock: 0,
      publishImmediately: true,
      specs: {},
      description: '',
    },
  })

  const onSubmit = async (values: LiquidCoolerFormValues) => {
    try {
      const created = await createLiquidCooler(values)
      if (stagedImages.length) await uploadProductImages(created.id, stagedImages)
      if (stagedModelAssets.length) await uploadModelAssets(created.id, stagedModelAssets)
      navigate('/inventory/liquid-cooler')
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setError('root', { message: message ?? 'เพิ่มสินค้าไม่สำเร็จ กรุณาลองใหม่' })
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">เพิ่มสินค้าใหม่</h1>
            <p className="text-sm text-gray-400">กรอกข้อมูลของชุดน้ำที่เพิ่มในระบบคลังสินค้า</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/inventory/liquid-cooler')}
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
              {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกสินค้า'}
            </button>
          </div>
        </div>

        {errors.root && <p className="mt-2 text-sm text-rose-500">{errors.root.message}</p>}

        <div className="mt-4 grid grid-cols-1 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">ชื่อสินค้า (Product Name)</label>
            <input
              type="text"
              placeholder="เช่น ID-COOLING SL240"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
              {...register('name')}
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>
        </div>

        <LiquidCoolerFormFields
          mode="create"
          register={register}
          errors={errors}
          watch={watch}
          setValue={setValue}
          stagedImages={stagedImages}
          onStagedImagesChange={setStagedImages}
          stagedModelAssets={stagedModelAssets}
          onStagedModelAssetsChange={setStagedModelAssets}
        />
      </form>
    </main>
  )
}
