import { useEffect, useState } from 'react'
import { useConfirm } from '../../../hooks/useConfirmDialog'
import { formResolver } from '../../../lib/formResolver'
import { useForm } from 'react-hook-form'
import { FiSave, FiTrash2, FiX } from 'react-icons/fi'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { LiquidCoolerFormFields } from '../../../components/inventory/liquid-cooler/LiquidCoolerFormFields'
import { liquidCoolerFormSchema, type LiquidCoolerFormValues } from '../../../schemas/liquid-cooler.schema'
import { deleteLiquidCooler, getLiquidCoolerDetail, saveLiquidCooler } from '../../../services/liquid-cooler.service'
import type { LiquidCooler } from '../../../types/liquid-cooler'
import { toPromoEnabled } from '../../../lib/promoPrice'

type LoadStatus = 'loading' | 'error' | 'not_found' | 'success'

export function LiquidCoolerEditPage({ readOnly = false }: { readOnly?: boolean }) {
  const { liquidCoolerId = '' } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [detail, setDetail] = useState<LiquidCooler | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LiquidCoolerFormValues>({
    resolver: formResolver(liquidCoolerFormSchema),
  })

  useEffect(() => {
    let cancelled = false

    getLiquidCoolerDetail(liquidCoolerId)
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
  }, [liquidCoolerId, reset])

  const onSubmit = async (values: LiquidCoolerFormValues) => {
    await saveLiquidCooler(liquidCoolerId, values)
    navigate('/inventory/liquid-cooler')
  }

  const confirm = useConfirm()

  const handleDelete = async () => {
    if (!(await confirm('ยืนยันการลบชุดน้ำนี้?'))) return
    await deleteLiquidCooler(liquidCoolerId)
    navigate('/inventory/liquid-cooler', { state: { toast: { type: 'success', message: 'ลบชุดน้ำสำเร็จ' } } })
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
    )
  }

  if (status === 'not_found') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm text-gray-400">
        <p>ไม่พบชุดน้ำที่ต้องการ</p>
        <Link to="/inventory/liquid-cooler" className="text-rose-500 hover:underline">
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

  const pageTitle = readOnly ? 'ดูชุดน้ำ' : 'แก้ไขชุดน้ำ'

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
              onClick={() => navigate('/inventory/liquid-cooler')}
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

        <LiquidCoolerFormFields
          mode="edit"
          readOnly={readOnly}
          productId={liquidCoolerId}
          register={register}
          errors={errors}
          watch={watch}
          setValue={setValue}
        />
      </form>
    </main>
  )
}
