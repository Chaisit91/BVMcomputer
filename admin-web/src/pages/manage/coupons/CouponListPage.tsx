import { useEffect, useMemo, useState } from 'react'
import { useConfirm } from '../../../hooks/useConfirmDialog'
import { useScheduleDelete } from '../../../hooks/usePendingDelete'
import { FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { Badge } from '../../../components/ui/Badge'
import { StatChip } from '../../../components/ui/SummaryCard'
import { Toggle } from '../../../components/ui/Toggle'
import { deriveCouponStatus } from '../../../lib/couponStatus'
import { formatDateTime } from '../../../lib/formatDate'
import { deleteCoupon, getCoupons, updateCouponActive } from '../../../services/coupon.service'
import type { Coupon, CouponStatus } from '../../../types/coupon'

type LoadStatus = 'loading' | 'error' | 'success'

const statusFilterOptions: { value: 'all' | CouponStatus; label: string }[] = [
  { value: 'all', label: 'สถานะทั้งหมด' },
  { value: 'active', label: 'ใช้งานอยู่' },
  { value: 'scheduled', label: 'รอถึงเวลาเริ่ม' },
  { value: 'inactive', label: 'ปิดใช้งาน' },
  { value: 'used_up', label: 'ใช้ครบแล้ว' },
  { value: 'expired', label: 'หมดอายุ' },
]

const ended: Partial<Record<CouponStatus, string>> = { expired: 'หมดอายุ', used_up: 'ใช้ครบแล้ว' }

function formatDiscount(coupon: Coupon) {
  if (coupon.discountType === 'fixed') return `฿${coupon.discountValue.toLocaleString()}`
  return `${coupon.discountValue}%${coupon.maxDiscount ? ` (สูงสุด ฿${coupon.maxDiscount.toLocaleString()})` : ''}`
}

export function CouponListPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | CouponStatus>('all')

  useEffect(() => {
    let cancelled = false
    getCoupons()
      .then((result) => {
        if (!cancelled) {
          setCoupons(result)
          setStatus('success')
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const summary = useMemo(
    () => ({
      total: coupons.length,
      active: coupons.filter((c) => c.status === 'active').length,
      inactive: coupons.filter((c) => c.status === 'inactive').length,
      ended: coupons.filter((c) => ended[c.status]).length,
    }),
    [coupons],
  )

  const toggleActive = async (coupon: Coupon) => {
    const nextActive = !coupon.active
    await updateCouponActive(coupon.id, nextActive)
    setCoupons((prev) =>
      prev.map((item) =>
        item.id === coupon.id ? { ...item, active: nextActive, status: deriveCouponStatus({ ...item, active: nextActive }) } : item,
      ),
    )
  }

  const confirm = useConfirm()
  const scheduleDelete = useScheduleDelete()

  const handleDelete = async (coupon: Coupon) => {
    if (!(await confirm(`ยืนยันการลบโค้ดส่วนลด "${coupon.code}"?`))) return
    setCoupons((prev) => prev.filter((item) => item.id !== coupon.id))
    scheduleDelete(`ลบโค้ดส่วนลด "${coupon.code}" สำเร็จ`, () => deleteCoupon(coupon.id), () => {
      setCoupons((prev) => [...prev, coupon])
    })
  }

  const visibleCoupons = useMemo(() => {
    const query = search.trim().toLowerCase()
    return coupons.filter((coupon) => {
      const matchesSearch = query === '' || coupon.code.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'all' || coupon.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [coupons, search, statusFilter])

  if (status === 'loading') {
    return <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
  }
  if (status === 'error') {
    return <div className="flex min-h-screen items-center justify-center text-sm text-rose-500">โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่</div>
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">จัดการโค้ดส่วนลด</h1>
          <p className="text-sm text-gray-400">สร้างและจัดการโค้ดส่วนลดสำหรับใช้ตอนลูกค้าเช็คเอาท์</p>
        </div>
        <Link to="/manage/coupons/new" className="btn-primary">
          <FiPlus size={16} />
          เพิ่มโค้ดส่วนลด
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatChip dotColor="bg-gray-400" label="โค้ดทั้งหมด" value={String(summary.total)} />
        <StatChip dotColor="bg-emerald-500" label="ใช้งานอยู่" value={String(summary.active)} />
        <StatChip dotColor="bg-gray-400" label="ปิดใช้งาน" value={String(summary.inactive)} />
        <StatChip dotColor="bg-rose-500" label="หมดอายุ / ใช้ครบแล้ว" value={String(summary.ended)} />
      </div>

      <div className="card p-5">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ค้นหาโค้ดส่วนลด..."
            className="min-w-[260px] flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
          />
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'all' | CouponStatus)}
            className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-rose-400"
          >
            {statusFilterOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {visibleCoupons.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">ไม่พบโค้ดส่วนลดที่ค้นหา</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="whitespace-nowrap text-xs text-gray-400">
                  <th className="pb-3 pr-4 font-medium">โค้ด</th>
                  <th className="pb-3 pr-4 font-medium">ส่วนลด</th>
                  <th className="pb-3 pr-4 font-medium">ยอดซื้อขั้นต่ำ</th>
                  <th className="pb-3 pr-4 font-medium">ใช้ไปแล้ว</th>
                  <th className="pb-3 pr-4 font-medium">ช่วงเวลาที่ใช้ได้</th>
                  <th className="pb-3 pr-4 font-medium">สถานะ</th>
                  <th className="pb-3 pr-4 font-medium">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {visibleCoupons.map((coupon) => (
                  <tr key={coupon.id} className="whitespace-nowrap hover:bg-gray-50/80">
                    <td className="py-3 pr-4 font-medium text-gray-800">{coupon.code}</td>
                    <td className="py-3 pr-4 text-gray-600">{formatDiscount(coupon)}</td>
                    <td className="py-3 pr-4 text-gray-600">{coupon.minSubtotal > 0 ? `฿${coupon.minSubtotal.toLocaleString()}` : 'ไม่มี'}</td>
                    <td className="py-3 pr-4 text-gray-600">
                      {coupon.usedCount.toLocaleString()} / {coupon.usageLimit?.toLocaleString() ?? 'ไม่จำกัด'}
                    </td>
                    <td className="py-3 pr-4 text-xs leading-relaxed text-gray-600">
                      {formatDateTime(coupon.startDate)}
                      <br />
                      ถึง {formatDateTime(coupon.endDate)}
                    </td>
                    <td className="py-3 pr-4">
                      {ended[coupon.status] ? (
                        <Badge variant="neutral">{ended[coupon.status]}</Badge>
                      ) : (
                        <Toggle checked={coupon.active} onChange={() => toggleActive(coupon)} label={coupon.status === 'scheduled' ? 'รอเริ่ม' : undefined} />
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/manage/coupons/${coupon.id}/edit`}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                          aria-label="แก้ไข"
                        >
                          <FiEdit2 size={16} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(coupon)}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-rose-500"
                          aria-label="ลบ"
                        >
                          <FiTrash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-4 text-xs text-gray-400">
          แสดง 1-{visibleCoupons.length} จาก {coupons.length} รายการ
        </p>
      </div>
    </main>
  )
}
