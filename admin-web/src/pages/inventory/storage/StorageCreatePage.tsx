import { useState } from 'react'
import { formResolver } from '../../../lib/formResolver'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { FiSave, FiX } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { StorageFormFields } from '../../../components/inventory/storage/StorageFormFields'
import { storageFormSchema, type StorageFormValues } from '../../../schemas/storage.schema'
import { createStorage } from '../../../services/storage.service'
import { uploadModelAssets } from '../../../services/productModelAsset.service'
import { uploadProductImages } from '../../../services/productImage.service'
import type { ExtraSpec } from '../../../types/storage'

export function StorageCreatePage() {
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
  } = useForm<StorageFormValues>({
    resolver: formResolver(storageFormSchema),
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

  const submitAs = async (values: StorageFormValues, status: StorageFormValues['status']) => {
    try {
      const created = await createStorage({ ...values, status, videoLinks, extraSpecs })
      if (stagedImages.length) await uploadProductImages(created.id, stagedImages)
      if (stagedModelAssets.length) await uploadModelAssets(created.id, stagedModelAssets)
      navigate('/inventory/storage')
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setError('root', { message: message ?? 'เพิ่มสินค้าไม่สำเร็จ กรุณาลองใหม่' })
    }
  }

  const onPublish = handleSubmit((values) => submitAs(values, values.status))
  const onSaveUnpublished = handleSubmit((values) => submitAs(values, 'inactive'))

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <form onSubmit={onPublish} noValidate>
        <div>
          <h1 className="text-xl font-bold text-gray-900">เพิ่มอุปกรณ์จัดเก็บข้อมูลใหม่ (Add New Storage)</h1>
          <p className="text-sm text-gray-400">กรอกข้อมูลอุปกรณ์จัดเก็บข้อมูลใหม่เข้าสู่ระบบคลังสินค้า</p>
        </div>

        <StorageFormFields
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

        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-6">
          <button
            type="button"
            onClick={() => navigate('/inventory/storage')}
            className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
          >
            <FiX size={16} />
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={onSaveUnpublished}
            disabled={isSubmitting}
            className="btn-secondary"
          >
            บันทึกสินค้าไม่เผยแพร่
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
