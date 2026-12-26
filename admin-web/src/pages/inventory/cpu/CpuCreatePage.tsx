import { useState } from 'react'
import { formResolver } from '../../../lib/formResolver'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { FiSave, FiX } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { CpuFormFields } from '../../../components/inventory/cpu/CpuFormFields'
import { cpuFormSchema, type CpuFormValues } from '../../../schemas/cpu.schema'
import { createCpu } from '../../../services/cpu.service'
import { uploadModelAssets } from '../../../services/productModelAsset.service'
import { uploadProductImages } from '../../../services/productImage.service'
import type { CpuBenchmark } from '../../../types/cpu'

export function CpuCreatePage() {
  const navigate = useNavigate()
  const [benchmarks, setBenchmarks] = useState<CpuBenchmark[]>([])
  const [videoLinks, setVideoLinks] = useState<string[]>([])
  const [stagedImages, setStagedImages] = useState<File[]>([])
  const [stagedModelAssets, setStagedModelAssets] = useState<File[]>([])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CpuFormValues>({
    resolver: formResolver(cpuFormSchema),
    defaultValues: {
      sku: '',
      name: '',
      brand: undefined,
      series: '',
      processorNumber: '',
      socket: '',
      cores: undefined,
      threads: undefined,
      baseFrequencyGhz: undefined,
      maxTurboFrequencyGhz: undefined,
      l2CacheMb: undefined,
      l3CacheMb: undefined,
      graphics: '',
      tdpWatts: undefined,
      warrantyYears: undefined,
      specs: {},
      sellingPrice: undefined,
      costPrice: undefined,
      promoEnabled: false,
      promoPrice: 0,
      stock: undefined,
      status: 'active',
      publishImmediately: true,
      description: '',
    },
  })

  const onSubmit = async (values: CpuFormValues) => {
    try {
      const created = await createCpu({ ...values, benchmarks, videoLinks })
      if (stagedImages.length) await uploadProductImages(created.id, stagedImages)
      if (stagedModelAssets.length) await uploadModelAssets(created.id, stagedModelAssets)
      navigate('/inventory/cpu')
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
          <p className="text-sm text-gray-400">กรอกข้อมูลสินค้าที่ต้องการเพิ่มเข้าสู่ระบบคลังสินค้าเดสก์ทอป</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-gray-700">ชื่อสินค้า (Product Name) *</label>
            <input
              type="text"
              placeholder="เช่น AMD Ryzen 5 5600X"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
              {...register('name')}
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>
        </div>

        <CpuFormFields
          mode="create"
          register={register}
          errors={errors}
          watch={watch}
          setValue={setValue}
          benchmarks={benchmarks}
          onBenchmarksChange={setBenchmarks}
          videoLinks={videoLinks}
          onVideoLinksChange={setVideoLinks}
          stagedImages={stagedImages}
          onStagedImagesChange={setStagedImages}
          stagedModelAssets={stagedModelAssets}
          onStagedModelAssetsChange={setStagedModelAssets}
        />

        {errors.root && <p className="mt-4 text-sm text-rose-500">{errors.root.message}</p>}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/inventory/cpu')}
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
      </form>
    </main>
  )
}
