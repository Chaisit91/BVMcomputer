import { useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { FiCreditCard, FiImage, FiSave, FiUpload, FiX } from 'react-icons/fi'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge } from '../../../components/ui/Badge'
import { ProductPicker } from '../../../components/ui/ProductPicker'
import { customBuildEditSchema, type CustomBuildEditFormValues } from '../../../schemas/customBuild.schema'
import {
  convertCustomBuildToOrder,
  getCustomBuildDetail,
  saveCustomBuild,
  uploadAiPreviewImage,
  type ConvertToOrderResult,
} from '../../../services/customBuild.service'
import { COMPONENT_SLOTS, COMPONENT_SLOT_LABELS, COMPONENT_SLOT_TO_API_CATEGORY } from '../../../types/componentSlots'
import type { BuildStatus, CustomBuild } from '../../../types/customBuild'

type LoadStatus = 'loading' | 'error' | 'not_found' | 'success'

const statusOptions: { value: BuildStatus; label: string }[] = [
  { value: 'pending', label: 'รอดำเนินการ' },
  { value: 'in_progress', label: 'กำลังดำเนินการ' },
  { value: 'done', label: 'เสร็จสิ้น' },
  { value: 'cancelled', label: 'ยกเลิก' },
]

const statusBadgeVariant: Record<BuildStatus, 'success' | 'warning' | 'info' | 'danger'> = {
  done: 'success',
  pending: 'warning',
  in_progress: 'info',
  cancelled: 'danger',
}

export function CustomBuildEditPage({ readOnly = false }: { readOnly?: boolean }) {
  const { orderId = '' } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [detail, setDetail] = useState<CustomBuild | null>(null)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const imageInputRef = useRef<HTMLInputElement>(null)

  const [convertOpen, setConvertOpen] = useState(false)
  const [converting, setConverting] = useState(false)
  const [convertError, setConvertError] = useState('')
  const [convertResult, setConvertResult] = useState<ConvertToOrderResult | null>(null)
  const [convertForm, setConvertForm] = useState({
    customerPhone: '',
    shippingAddress: '',
    subdistrict: '',
    district: '',
    province: '',
    postalCode: '',
    paymentMethod: 'bank',
  })

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CustomBuildEditFormValues>({
    resolver: zodResolver(customBuildEditSchema),
  })

  useEffect(() => {
    let cancelled = false

    getCustomBuildDetail(orderId)
      .then((result) => {
        if (cancelled) return
        if (!result) {
          setStatus('not_found')
          return
        }
        setDetail(result)
        reset({
          status: result.status,
          components: result.componentIds,
          prices: result.prices,
          notes: result.notes,
        })
        setStatus('success')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [orderId, reset])

  const watchedPrices = watch('prices')
  const total = watchedPrices
    ? Object.values(watchedPrices).reduce((sum: number, price) => sum + (Number(price) || 0), 0)
    : 0

  const onSubmit = async (values: CustomBuildEditFormValues) => {
    await saveCustomBuild(orderId, values)
    navigate('/inventory/custom-build')
  }

  const MAX_IMAGE_BYTES = 5 * 1024 * 1024

  const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setUploadError('')
    if (!file.type.startsWith('image/')) {
      setUploadError('เลือกไฟล์รูปภาพเท่านั้น')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('ไฟล์ต้องมีขนาดไม่เกิน 5MB')
      return
    }

    setUploadingImage(true)
    try {
      const updated = await uploadAiPreviewImage(orderId, file)
      setDetail(updated)
    } catch (err) {
      const serverMessage = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setUploadError(serverMessage ?? 'อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setUploadingImage(false)
    }
  }

  const handleConvertToOrder = async () => {
    setConverting(true)
    setConvertError('')
    try {
      const result = await convertCustomBuildToOrder(orderId, convertForm)
      setConvertResult(result)
      setDetail((prev) => (prev ? { ...prev, orderId: result.orderId } : prev))
    } catch (err) {
      const serverMessage = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setConvertError(serverMessage ?? 'แปลงเป็นคำสั่งซื้อไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setConverting(false)
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
    )
  }

  if (status === 'not_found') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm text-gray-400">
        <p>ไม่พบข้อมูลสเปคที่ต้องการดู</p>
        <Link to="/inventory/custom-build" className="text-rose-500 hover:underline">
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

  const pageTitle = readOnly ? 'ดูรายละเอียดสเปคเครื่อง' : 'แก้ไขรายละเอียดสเปคเครื่อง'
  const inputClass =
    'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-default disabled:text-gray-500'

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-gray-900">{pageTitle}</h1>
              <Badge variant={statusBadgeVariant[detail.status]}>
                {statusOptions.find((option) => option.value === detail.status)?.label}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-gray-500">
              ออเดอร์: <span className="font-medium text-gray-700">{detail.orderNo}</span>
              {'   '}
              ลูกค้า: <span className="font-medium text-gray-700">{detail.customer}</span>
            </p>
          </div>

          <div className="flex items-end gap-3">
            <div>
              <label className="mb-1 block text-xs text-gray-400">สถานะ:</label>
              <select
                disabled={readOnly}
                {...register('status')}
                className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none focus:border-rose-400 disabled:cursor-default disabled:text-gray-500"
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <section className="card p-5 xl:col-span-2">
            <h2 className="mb-4 border-b border-gray-100 pb-3 text-sm font-semibold text-gray-800">
              {readOnly ? 'ข้อมูลอุปกรณ์สเปคคอมพิวเตอร์' : 'ปรับปรุงข้อมูลอุปกรณ์สเปคคอมพิวเตอร์ (เลือกจากสินค้าจริงในคลัง)'}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {COMPONENT_SLOTS.map((slot) => (
                <div key={slot}>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">{COMPONENT_SLOT_LABELS[slot]}</label>
                  <ProductPicker
                    category={COMPONENT_SLOT_TO_API_CATEGORY[slot]}
                    value={watch(`components.${slot}`)}
                    onChange={(productId) => setValue(`components.${slot}`, productId)}
                    disabled={readOnly}
                    className={inputClass}
                    selectedLabel={detail.components[slot]}
                  />
                  {errors.components?.[slot] && (
                    <p className="mt-1 text-xs text-red-500">{errors.components[slot]?.message}</p>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-4">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">หมายเหตุเพิ่มเติม</label>
              <textarea disabled={readOnly} rows={3} className={inputClass} {...register('notes')} />
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-4 text-sm font-semibold text-gray-800">
              {readOnly ? 'ราคาอุปกรณ์รายชิ้น' : 'แก้ไขราคาอุปกรณ์รายชิ้น'}
            </h2>
            <div className="space-y-3">
              {COMPONENT_SLOTS.map((slot) => (
                <div key={slot} className="flex items-center justify-between gap-3">
                  <p className="min-w-0 flex-1 truncate text-sm text-gray-600">{COMPONENT_SLOT_LABELS[slot]}</p>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="text-xs text-gray-400">฿</span>
                    <input
                      type="number"
                      disabled={readOnly}
                      className="w-24 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-right text-sm text-gray-900 outline-none focus:border-rose-400 disabled:cursor-default disabled:text-gray-500"
                      {...register(`prices.${slot}`, { valueAsNumber: true })}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
              <p className="text-sm font-medium text-gray-600">ราคารวมคำนวณใหม่</p>
              <p className="text-xl font-bold text-rose-500">฿{total.toLocaleString()}</p>
            </div>
          </section>
        </div>

        <section className="mt-6 card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-gray-800">
            <FiImage className="text-gray-400" />
            รูปตัวอย่างจาก AI
          </h2>
          <p className="mb-4 text-xs text-gray-400">
            รูปที่ AI สร้างประกอบจากสเปกที่เลือก — ใช้ตรวจดูว่ารูปที่ได้ตรงกับที่ลูกค้าเลือกและดูดีไหม
          </p>
          {uploadError && <p className="mb-3 text-xs text-red-500">{uploadError}</p>}
          <div className="flex flex-wrap items-start gap-4">
            {detail.aiPreviewImageUrl ? (
              <img
                src={detail.aiPreviewImageUrl}
                alt={`รูปตัวอย่าง AI ของ ${detail.customer}`}
                className="h-48 w-48 rounded-xl border border-gray-100 object-cover"
              />
            ) : (
              <div className="flex h-48 w-48 items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 text-center text-xs text-gray-400">
                ยังไม่มีรูปตัวอย่างจาก AI
              </div>
            )}
            {!readOnly && (
              <div>
                <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => imageInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-60"
                >
                  <FiUpload size={14} />
                  {uploadingImage ? 'กำลังอัปโหลด...' : detail.aiPreviewImageUrl ? 'เปลี่ยนรูป' : 'แนบรูปตัวอย่าง'}
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="mt-6 card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-gray-800">
            <FiCreditCard className="text-gray-400" />
            การชำระเงิน
          </h2>
          {detail.orderId ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-500">สเปคนี้ถูกแปลงเป็นคำสั่งซื้อแล้ว</p>
              <Link to={`/manage/orders/${detail.orderId}/edit`} className="btn-secondary">
                ไปที่คำสั่งซื้อ →
              </Link>
            </div>
          ) : (
            <>
              <p className="mb-4 text-xs text-gray-400">
                กรณีลูกค้าไม่ได้สมัครสมาชิก/ล็อกอินหน้าบ้าน — แปลงสเปคนี้เป็นคำสั่งซื้อจริงเพื่อให้ลูกค้าโอนเงินได้โดยไม่ต้องใช้เว็บเลย
              </p>
              {!readOnly && (
                <button type="button" onClick={() => setConvertOpen(true)} className="btn-secondary">
                  แปลงเป็นคำสั่งซื้อ
                </button>
              )}
            </>
          )}
        </section>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/inventory/custom-build')}
            className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
          >
            <FiX size={16} />
            {readOnly ? 'ปิด' : 'ยกเลิก'}
          </button>
          {!readOnly && (
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary"
            >
              <FiSave size={16} />
              {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
            </button>
          )}
        </div>
      </form>

      {convertOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !converting && setConvertOpen(false)}>
          <div onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            {convertResult ? (
              <>
                <h2 className="mb-1 text-base font-semibold text-gray-900">แปลงเป็นคำสั่งซื้อสำเร็จ</h2>
                <p className="mb-4 text-xs text-gray-400">ส่งรหัสคำสั่งซื้อและยอดนี้ให้ลูกค้าเพื่อโอนเงินได้เลย</p>
                <div className="space-y-2 rounded-xl border border-gray-100 bg-gray-50 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">รหัสคำสั่งซื้อ</span>
                    <span className="font-semibold text-gray-900">{convertResult.orderCode}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">ยอดที่ต้องชำระ</span>
                    <span className="font-semibold text-rose-500">฿{convertResult.total.toLocaleString()}</span>
                  </div>
                </div>
                <div className="mt-5 flex gap-3">
                  <Link to={`/manage/orders/${convertResult.orderId}/edit`} className="btn-primary flex-1 justify-center">
                    ไปที่คำสั่งซื้อ
                  </Link>
                  <button type="button" onClick={() => setConvertOpen(false)} className="btn-secondary">
                    ปิด
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="mb-1 text-base font-semibold text-gray-900">แปลงเป็นคำสั่งซื้อ</h2>
                <p className="mb-4 text-xs text-gray-400">
                  เว้นว่างได้ — ระบบจะดึงเบอร์โทร/ที่อยู่เริ่มต้นของลูกค้าให้อัตโนมัติถ้าผูกบัญชีไว้แล้ว
                </p>
                {convertError && <p className="mb-3 text-xs text-red-500">{convertError}</p>}
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs text-gray-500">เบอร์โทรลูกค้า</label>
                    <input
                      type="text"
                      value={convertForm.customerPhone}
                      onChange={(e) => setConvertForm({ ...convertForm, customerPhone: e.target.value })}
                      className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-rose-400"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-gray-500">ที่อยู่ / วิธีรับสินค้า</label>
                    <input
                      type="text"
                      placeholder="เช่น รับที่ร้าน หรือที่อยู่จัดส่ง"
                      value={convertForm.shippingAddress}
                      onChange={(e) => setConvertForm({ ...convertForm, shippingAddress: e.target.value })}
                      className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-rose-400"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-gray-500">วิธีชำระเงิน</label>
                    <select
                      value={convertForm.paymentMethod}
                      onChange={(e) => setConvertForm({ ...convertForm, paymentMethod: e.target.value })}
                      className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-rose-400"
                    >
                      <option value="bank">โอนผ่านธนาคาร</option>
                      <option value="qr">พร้อมเพย์ / สแกนจ่าย</option>
                      <option value="cod">เก็บเงินปลายทาง</option>
                    </select>
                  </div>
                </div>
                <div className="mt-5 flex gap-3">
                  <button type="button" disabled={converting} onClick={handleConvertToOrder} className="btn-primary flex-1 justify-center">
                    {converting ? 'กำลังสร้าง...' : 'ยืนยันแปลงเป็นคำสั่งซื้อ'}
                  </button>
                  <button type="button" disabled={converting} onClick={() => setConvertOpen(false)} className="btn-secondary">
                    ยกเลิก
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
