import { useEffect, useState } from 'react'
import { useConfirm } from '../../../hooks/useConfirmDialog'
import { formResolver } from '../../../lib/formResolver'
import { useForm } from 'react-hook-form'
import { FiSave, FiTrash2, FiX } from 'react-icons/fi'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { GpuFormFields } from '../../../components/inventory/gpu/GpuFormFields'
import { Badge } from '../../../components/ui/Badge'
import { toEditableStatus } from '../../../lib/productStatus'
import { toPromoEnabled } from '../../../lib/promoPrice'
import { gpuFormSchema, type GpuFormValues } from '../../../schemas/gpu.schema'
import { deleteGpu, getGpuDetail, saveGpu } from '../../../services/gpu.service'
import type { Gpu, GpuStatus } from '../../../types/gpu'

type LoadStatus = 'loading' | 'error' | 'not_found' | 'success'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-default disabled:text-gray-500'

const statusBadge: Record<GpuStatus, { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  active: { label: 'พร้อมจำหน่าย', variant: 'success' },
  inactive: { label: 'ปิดการขาย', variant: 'neutral' },
  preorder: { label: 'ของหมดสั่งจอง', variant: 'warning' },
  discontinued: { label: 'เลิกจำหน่าย', variant: 'danger' },
  low_stock: { label: 'ใกล้หมด', variant: 'warning' },
  out_of_stock: { label: 'สินค้าหมด', variant: 'danger' },
}

export function GpuEditPage({ readOnly = false }: { readOnly?: boolean }) {
  const { gpuId = '' } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [detail, setDetail] = useState<Gpu | null>(null)

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GpuFormValues>({
    resolver: formResolver(gpuFormSchema),
  })

  useEffect(() => {
    let cancelled = false

    getGpuDetail(gpuId)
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
          series: result.series,
          model: result.model,
          memorySize: result.memorySize,
          sellingPrice: result.sellingPrice,
          promoEnabled: toPromoEnabled(result.promoPrice),
          promoPrice: result.promoPrice ?? 0,
          stock: result.stock,
          status: toEditableStatus(result.status),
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
  }, [gpuId, reset])

  const onSubmit = async (values: GpuFormValues) => {
    await saveGpu(gpuId, values)
    navigate('/inventory/gpu')
  }

  const confirm = useConfirm()

  const handleDelete = async () => {
    if (!(await confirm('ยืนยันการลบการ์ดจอนี้?'))) return
    await deleteGpu(gpuId)
    navigate('/inventory/gpu', { state: { toast: { type: 'success', message: 'ลบการ์ดจอสำเร็จ' } } })
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
    )
  }

  if (status === 'not_found') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm text-gray-400">
        <p>ไม่พบการ์ดจอที่ต้องการ</p>
        <Link to="/inventory/gpu" className="text-rose-500 hover:underline">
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

  const pageTitle = readOnly ? 'ดูการ์ดจอ' : 'แก้ไขการ์ดจอ'

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-gray-900">{pageTitle}</h1>
          <Badge variant={statusBadge[detail.status].variant}>{statusBadge[detail.status].label}</Badge>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">ชื่อสินค้า (Product Name)</label>
            <input
              type="text"
              disabled={readOnly}
              className={inputClass}
              {...register('name')}
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">รหัสสินค้า (SKU)</label>
            <input type="text" disabled className={inputClass} {...register('sku')} />
            <p className="mt-1 text-xs text-gray-400">รหัสสินค้าถูกกำหนดโดยระบบ ไม่สามารถแก้ไขได้</p>
          </div>
        </div>

        <GpuFormFields readOnly={readOnly} productId={gpuId} register={register} errors={errors} watch={watch} setValue={setValue} />

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/inventory/gpu')}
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
                {isSubmitting ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </>
          )}
        </div>
      </form>
    </main>
  )
}
