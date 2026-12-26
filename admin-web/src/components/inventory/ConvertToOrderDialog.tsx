import { useState } from 'react'
import axios from 'axios'
import { Link } from 'react-router-dom'
import type { ConvertToOrderInput, ConvertToOrderResult } from '../../services/customBuild.service'

interface ConvertToOrderDialogProps {
  onConvert: (input: ConvertToOrderInput) => Promise<ConvertToOrderResult>
  onClose: () => void
  onDone: (result: ConvertToOrderResult) => void
}

const fieldClass = 'w-full rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-rose-400'

export function ConvertToOrderDialog({ onConvert, onClose, onDone }: ConvertToOrderDialogProps) {
  const [form, setForm] = useState({ customerPhone: '', shippingAddress: '', subdistrict: '', district: '', province: '', postalCode: '', paymentMethod: 'bank' })
  const [converting, setConverting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ConvertToOrderResult | null>(null)

  const submit = async () => {
    setConverting(true)
    setError('')
    try {
      const created = await onConvert(form)
      setResult(created)
      onDone(created)
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : err instanceof Error ? err.message : undefined
      setError(message ?? 'สร้างคำสั่งซื้อไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setConverting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !converting && onClose()}>
      <div onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        {result ? (
          <>
            <h2 className="mb-1 text-base font-semibold text-gray-900">สร้างคำสั่งซื้อสำเร็จ</h2>
            <p className="mb-4 text-xs text-gray-400">ลูกค้าที่ผูกบัญชีไว้จะเห็นคำสั่งซื้อนี้และชำระเงินได้ในหน้า "คำสั่งซื้อของฉัน" ทันที</p>
            <div className="space-y-2 rounded-xl border border-gray-100 bg-gray-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">รหัสคำสั่งซื้อ</span>
                <span className="font-semibold text-gray-900">{result.orderCode}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">ยอดที่ต้องชำระ</span>
                <span className="font-semibold text-rose-500">฿{result.total.toLocaleString()}</span>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <Link to={`/manage/orders/${result.orderId}/edit`} className="btn-primary flex-1 justify-center">
                ไปที่คำสั่งซื้อ
              </Link>
              <button type="button" onClick={onClose} className="btn-secondary">
                ปิด
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="mb-1 text-base font-semibold text-gray-900">สร้างคำสั่งซื้อให้ลูกค้า</h2>
            <p className="mb-4 text-xs text-gray-400">เว้นว่างได้ — ระบบจะดึงเบอร์โทร/ที่อยู่เริ่มต้นของลูกค้าให้อัตโนมัติถ้าผูกบัญชีไว้แล้ว</p>
            {error && <p className="mb-3 text-xs text-red-500">{error}</p>}
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-gray-500">เบอร์โทรลูกค้า</label>
                <input type="text" value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} className={fieldClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-500">ที่อยู่ / วิธีรับสินค้า</label>
                <input type="text" placeholder="เช่น รับที่ร้าน หรือที่อยู่จัดส่ง" value={form.shippingAddress} onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })} className={fieldClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-500">วิธีชำระเงิน</label>
                <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className={fieldClass}>
                  <option value="bank">โอนผ่านธนาคาร</option>
                  <option value="qr">พร้อมเพย์ / สแกนจ่าย</option>
                  <option value="cod">เก็บเงินปลายทาง</option>
                </select>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button type="button" disabled={converting} onClick={submit} className="btn-primary flex-1 justify-center">
                {converting ? 'กำลังสร้าง...' : 'ยืนยันสร้างคำสั่งซื้อ'}
              </button>
              <button type="button" disabled={converting} onClick={onClose} className="btn-secondary">
                ยกเลิก
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
