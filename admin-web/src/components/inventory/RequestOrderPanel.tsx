import { useState } from 'react'
import { FiCheck } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { canAccess } from '../../lib/permissions'
import type { ConvertToOrderInput, ConvertToOrderResult } from '../../services/customBuild.service'
import { useAppSelector } from '../../store/hooks'
import { ConvertToOrderDialog } from './ConvertToOrderDialog'

const STEPS = ['เลือกสินค้าให้ลูกค้า', 'สร้างคำสั่งซื้อให้ลูกค้า', 'ลูกค้าชำระเงิน แล้วจัดส่ง']

interface RequestOrderPanelProps {
  orderId: string | null
  cancelled: boolean
  /** At least one product with a price is on the form. */
  ready: boolean
  readOnly: boolean
  /** Saves the form first, then creates the order, so the order always matches what is on screen. */
  onConvert: (input: ConvertToOrderInput) => Promise<ConvertToOrderResult>
  onDone: (result: ConvertToOrderResult) => void
}

/** What staff do next with a build / upgrade request. Sits at the top of both edit pages. */
export function RequestOrderPanel({ orderId, cancelled, ready, readOnly, onConvert, onDone }: RequestOrderPanelProps) {
  const role = useAppSelector((state) => state.auth.user?.role)
  const [open, setOpen] = useState(false)
  if (cancelled && !orderId) return null

  const current = orderId ? 2 : ready ? 1 : 0
  const message = orderId
    ? 'สร้างคำสั่งซื้อแล้ว ลูกค้าเห็นและชำระเงินได้ในหน้าคำสั่งซื้อของตัวเอง ตรวจสลิปและจัดส่งต่อที่หน้าคำสั่งซื้อ'
    : ready
      ? 'ลูกค้ายังชำระเงินไม่ได้จนกว่าจะสร้างคำสั่งซื้อ กดแล้วระบบจะบันทึกหน้านี้และตัดสต็อกสินค้าให้'
      : 'เลือกสินค้าด้านล่างก่อน ราคาจะขึ้นให้เอง แล้วจึงสร้างคำสั่งซื้อได้'

  return (
    <section className="mt-6 rounded-2xl border border-rose-200 bg-rose-50/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ol className="flex flex-wrap items-center gap-x-6 gap-y-2" aria-label="ขั้นตอน">
          {STEPS.map((label, index) => (
            <li key={label} aria-current={index === current ? 'step' : undefined} className={`flex items-center gap-2 text-sm font-medium ${index <= current ? 'text-gray-900' : 'text-gray-400'}`}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${index < current ? 'bg-emerald-500 text-white' : index === current ? 'bg-rose-500 text-white' : 'bg-gray-200 text-gray-500'}`}>
                {index < current ? <FiCheck size={13} /> : index + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
        {orderId
          ? canAccess(role, '/manage/orders') && (
              <Link to={`/manage/orders/${orderId}/edit`} className="btn-primary">
                ไปที่คำสั่งซื้อ
              </Link>
            )
          : !readOnly && (
              <button type="button" disabled={!ready} onClick={() => setOpen(true)} className="btn-primary">
                สร้างคำสั่งซื้อให้ลูกค้า
              </button>
            )}
      </div>
      <p className="mt-3 text-xs text-gray-500">{message}</p>
      {open && <ConvertToOrderDialog onConvert={onConvert} onClose={() => setOpen(false)} onDone={onDone} />}
    </section>
  )
}
