import { useState } from 'react'
import { formResolver } from '../../../lib/formResolver'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { GpuFormFields } from '../../../components/inventory/gpu/GpuFormFields'
import { gpuFormSchema, type GpuFormValues } from '../../../schemas/gpu.schema'
import { createGpu } from '../../../services/gpu.service'
import { uploadModelAssets } from '../../../services/productModelAsset.service'
import { uploadProductImages } from '../../../services/productImage.service'

export function GpuCreatePage() {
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
  } = useForm<GpuFormValues>({
    resolver: formResolver(gpuFormSchema),
    defaultValues: {
      sku: '',
      name: '',
      brand: '',
      series: '',
      model: '',
      memorySize: '',
      sellingPrice: undefined,
      promoEnabled: false,
      promoPrice: 0,
      stock: undefined,
      status: 'active',
      specs: {},
      description: '',
    },
  })

  const onSubmit = async (values: GpuFormValues) => {
    try {
      const created = await createGpu(values)
      if (stagedImages.length) await uploadProductImages(created.id, stagedImages)
      if (stagedModelAssets.length) await uploadModelAssets(created.id, stagedModelAssets)
      navigate('/inventory/gpu')
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setError('root', { message: message ?? 'เพิ่มสินค้าไม่สำเร็จ กรุณาลองใหม่' })
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div>
          <h1 className="text-xl font-bold text-gray-900">เพิ่มการ์ดจอใหม่</h1>
          <p className="text-sm text-gray-400">กรอกข้อมูลสเปคสินค้าการ์ดจอใหม่เข้าสู่ระบบคลังสินค้า</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">ชื่อสินค้า (Product Name)</label>
            <input
              type="text"
              placeholder="กรอกชื่อสินค้าการ์ดจอ เช่น ASUS ROG Strix RTX 4070..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
              {...register('name')}
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>
        </div>

        <GpuFormFields
          register={register}
          errors={errors}
          watch={watch}
          setValue={setValue}
          stagedImages={stagedImages}
          onStagedImagesChange={setStagedImages}
          stagedModelAssets={stagedModelAssets}
          onStagedModelAssetsChange={setStagedModelAssets}
        />

        {errors.root && <p className="mt-4 text-sm text-rose-500">{errors.root.message}</p>}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/inventory/gpu')}
            className="btn-secondary"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary"
          >
            {isSubmitting ? 'กำลังบันทึก...' : 'เพิ่มสินค้า'}
          </button>
        </div>
      </form>
    </main>
  )
}
