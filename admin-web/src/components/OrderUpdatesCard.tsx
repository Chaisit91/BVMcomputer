import { useState } from 'react'
import { FiClock, FiTrash2 } from 'react-icons/fi'
import { formatDateTime } from '../lib/formatDate'
import { addOrderUpdate, deleteOrderUpdate } from '../services/order.service'
import type { Order } from '../types/order'
import { typed } from '../i18n'

const inputClass =
  'rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100'

/** The history the customer sees on their tracking page, plus a box to add a line by hand. Saves on its own. */
export function OrderUpdatesCard({ orderId, initial }: { orderId: string; initial: Order['updates'] }) {
  const [updates, setUpdates] = useState(initial)
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch {
      setError('บันทึกไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setBusy(false)
    }
  }
  const add = () =>
    run(async () => {
      const created = await addOrderUpdate(orderId, description, location)
      setUpdates((prev) => [created, ...prev])
      setDescription('')
      setLocation('')
    })
  const remove = (id: string) =>
    run(async () => {
      await deleteOrderUpdate(orderId, id)
      setUpdates((prev) => prev.filter((update) => update.id !== id))
    })

  return (
    <section className="card p-6">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-800">
        <FiClock className="text-rose-500" />
        ประวัติที่ลูกค้าเห็น
      </h2>
      <p className="mt-1 text-xs text-gray-400">ระบบเพิ่มให้เองเมื่อเปลี่ยนสถานะ ชำระเงิน หรือขั้นตอนจัดส่ง ใช้ช่องนี้เมื่อต้องการแจ้งเรื่องอื่น</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} placeholder="เช่น พัสดุล่าช้า 1 วัน เนื่องจากฝนตกหนัก" aria-label="ข้อความอัปเดต" className={`${inputClass} min-w-[240px] flex-[2]`} />
        <input value={location} maxLength={200} onChange={(e) => setLocation(e.target.value)} placeholder="สถานที่ (ไม่บังคับ)" aria-label="สถานที่" className={`${inputClass} min-w-[160px] flex-1`} />
        <button type="button" onClick={() => void add()} disabled={busy || !description.trim()} className="btn-secondary disabled:opacity-50">
          แจ้งลูกค้า
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
      {updates.length === 0 ? (
        <p className="mt-4 text-sm text-gray-400">ยังไม่มีการอัปเดต</p>
      ) : (
        <ul className="mt-4 divide-y divide-gray-50">
          {updates.map((update) => (
            <li key={update.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="text-sm text-gray-800">{typed(update.description)}</p>
                <p className="text-xs text-gray-400">
                  {formatDateTime(update.at)}
                  {update.location && ` • ${typed(update.location)}`}
                </p>
              </div>
              <button type="button" onClick={() => void remove(update.id)} disabled={busy} aria-label="ลบข้อความนี้" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-rose-500">
                <FiTrash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
