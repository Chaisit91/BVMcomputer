import { useState } from 'react'
import { formResolver } from '../../../lib/formResolver'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { PsuFormFields } from '../../../components/inventory/psu/PsuFormFields'
import { psuFormSchema, type PsuFormValues } from '../../../schemas/psu.schema'
import { createPsu } from '../../../services/psu.service'
import { uploadModelAssets } from '../../../services/productModelAsset.service'
import { uploadProductImages } from '../../../services/productImage.service'
import type { ExtraSpec } from '../../../types/psu'

export function PsuCreatePage() {
  const navigate = useNavigate()
  const [videoLinks, setVideoLinks] = useState<string[]>([])
  const [extraSpecs, setExtraSpecs] = useState<ExtraSpec[]>([])
  const [stagedImages, setStagedImages] = useState<File[]>([])
  const [stagedModelAssets, setStagedModelAssets] = useState<File[]>([])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PsuFormValues>({
    resolver: formResolver(psuFormSchema),
    defaultValues: {
      sku: '',
      name: '',
      brand: '',
      sellingPrice: undefined,
      promoEnabled: false,
      promoPrice: 0,
      stock: undefined,
      status: 'active',
      specs: {},
      description: '',
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const created = await createPsu({ ...values, videoLinks, extraSpecs })
      if (stagedImages.length) await uploadProductImages(created.id, stagedImages)
      if (stagedModelAssets.length) await uploadModelAssets(created.id, stagedModelAssets)
      navigate('/inventory/psu')
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setError('root', { message: message ?? 'เพิ่มสินค้าไม่สำเร็จ กรุณาลองใหม่' })
    }
  })

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <form onSubmit={onSubmit} noValidate>
        <div>
          <h1 className="text-xl font-bold text-gray-900">เพิ่มพาวเวอร์ซัพพลายใหม่ (Add New Power Supply)</h1>
          <p className="text-sm text-gray-400">สร้างรายการสินค้าใหม่ในคลังระบบ BVMcomputer</p>
        </div>

        <PsuFormFields
          showSku={false}
          register={register}
          errors={errors}
          watch={watch}
          setValue={setValue}
          videoLinks={videoLinks}
          onVideoLinksChange={setVideoLinks}
          extraSpecs={extraSpecs}
          onExtraSpecsChange={setExtraSpecs}
          stagedImages={stagedImages}
          onStagedImagesChange={setStagedImages}
          stagedModelAssets={stagedModelAssets}
          onStagedModelAssetsChange={setStagedModelAssets}
        />

        {errors.root && <p className="mt-4 text-sm text-rose-500">{errors.root.message}</p>}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-6">
          <p className="text-xs text-gray-400">* กรุณาตรวจสอบข้อมูลสเปคทางเทคนิคให้ถูกต้องเรียบร้อยก่อนกดปุ่มบันทึก</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/inventory/psu')}
              className="btn-secondary"
            >
              ยกเลิกการทำงาน
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary"
            >
              บันทึกสินค้าใหม่
            </button>
          </div>
        </div>
      </form>
    </main>
  )
}
