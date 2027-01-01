import { useEffect, useState } from 'react'
import { useConfirm } from '../../../hooks/useConfirmDialog'
import { formResolver } from '../../../lib/formResolver'
import { useForm } from 'react-hook-form'
import { FiSave, FiTrash2, FiX } from 'react-icons/fi'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AirCoolerFormFields } from '../../../components/inventory/air-cooler/AirCoolerFormFields'
import { airCoolerFormSchema, type AirCoolerFormValues } from '../../../schemas/air-cooler.schema'
import { deleteAirCooler, getAirCoolerDetail, saveAirCooler } from '../../../services/air-cooler.service'
import type { AirCooler } from '../../../types/air-cooler'
import { toPromoEnabled } from '../../../lib/promoPrice'

type LoadStatus = 'loading' | 'error' | 'not_found' | 'success'

export function AirCoolerEditPage({ readOnly = false }: { readOnly?: boolean }) {
  const { airCoolerId = '' } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [detail, setDetail] = useState<AirCooler | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AirCoolerFormValues>({
    resolver: formResolver(airCoolerFormSchema),
  })

  useEffect(() => {
    let cancelled = false

    getAirCoolerDetail(airCoolerId)
      .then((result) => {
        if (cancelled) return
        if (!result) {
          setStatus('not_found')
          return
        }
        setDetail(result)
        reset({
          sku: result.sku,
          name: result.name,
          brand: result.brand,
          sellingPrice: result.sellingPrice,
          promoEnabled: toPromoEnabled(result.promoPrice),
          promoPrice: result.promoPrice ?? 0,
          costPrice: result.costPrice,
          stock: result.stock,
          publishImmediately: result.publishImmediately,
          specs: result.specs,
          description: result.description,
          badge: result.badge,
          isRecommended: result.isRecommended,
        })
        setStatus('success')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [airCoolerId, reset])

  const onSubmit = async (values: AirCoolerFormValues) => {
    await saveAirCooler(airCoolerId, values)
    navigate('/inventory/air-cooler')
  }

  const confirm = useConfirm()

  const handleDelete = async () => {
    if (!(await confirm('ยืนยันการลบซิงค์ลมนี้?'))) return
    await deleteAirCooler(airCoolerId)
    navigate('/inventory/air-cooler', { state: { toast: { type: 'success', message: 'ลบซิงค์ลมสำเร็จ' } } })
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
    )
  }

  if (status === 'not_found') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm text-gray-400">
        <p>ไม่พบซิงค์ลมที่ต้องการ</p>
        <Link to="/inventory/air-cooler" className="text-rose-500 hover:underline">
          กลับไปหน้ารายการ
        </Link>
      </div>
    )
  }

  if (status === 'error' || !detail) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-rose-500">
        โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่
      </div>
    )
  }

  const pageTitle = readOnly ? 'ดูซิงค์ลม' : 'แก้ไขซิงค์ลม'

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{pageTitle}</h1>
            <p className="text-sm text-gray-400">{detail.sku}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/inventory/air-cooler')}
              className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              <FiX size={16} />
              {readOnly ? 'ปิด' : 'ยกเลิก'}
            </button>
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-500 hover:bg-gray-50"
                >
                  <FiTrash2 size={16} />
                  ลบ
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary"
                >
                  <FiSave size={16} />
                  {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกสินค้า'}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">ชื่อสินค้า (Product Name)</label>
            <input
              type="text"
              disabled={readOnly}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-default disabled:text-gray-500"
              {...register('name')}
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">รหัสสินค้า (SKU)</label>
            <input
              type="text"
              disabled
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500 outline-none disabled:cursor-default"
              {...register('sku')}
            />
            <p className="mt-1 text-xs text-gray-400">รหัสสินค้าถูกกำหนดโดยระบบ ไม่สามารถแก้ไขได้</p>
          </div>
        </div>

        <AirCoolerFormFields
          mode="edit"
          readOnly={readOnly}
          productId={airCoolerId}
          register={register}
          errors={errors}
          watch={watch}
          setValue={setValue}
        />
      </form>
    </main>
  )
}
