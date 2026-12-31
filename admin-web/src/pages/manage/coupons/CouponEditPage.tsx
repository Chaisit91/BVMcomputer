import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CouponForm } from '../../../components/coupons/CouponForm'
import { getCouponDetail, saveCoupon } from '../../../services/coupon.service'
import type { Coupon } from '../../../types/coupon'

export function CouponEditPage() {
  const { couponId = '' } = useParams()
  // undefined = still loading, null = no such coupon.
  const [coupon, setCoupon] = useState<Coupon | null>()

  useEffect(() => {
    let cancelled = false
    void getCouponDetail(couponId).then((result) => {
      if (!cancelled) setCoupon(result)
    })
    return () => {
      cancelled = true
    }
  }, [couponId])

  if (coupon === undefined) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
  }
  if (coupon === null) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm text-gray-400">
        <p>ไม่พบโค้ดส่วนลดที่ต้องการ</p>
        <Link to="/manage/coupons" className="text-rose-500 hover:underline">
          กลับไปหน้าโค้ดส่วนลด
        </Link>
      </div>
    )
  }

  const { id, status: _status, usedCount, ...values } = coupon
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">แก้ไขโค้ดส่วนลด {coupon.code}</h1>
        <p className="text-sm text-gray-400">มีผลกับการใช้ครั้งต่อไป คำสั่งซื้อที่ใช้โค้ดนี้ไปแล้วไม่เปลี่ยน</p>
      </div>
      <CouponForm key={id} initial={values} usedCount={usedCount} submitLabel="บันทึกการเปลี่ยนแปลง" onSave={(next, changed) => saveCoupon(id, next, changed)} />
    </main>
  )
}
