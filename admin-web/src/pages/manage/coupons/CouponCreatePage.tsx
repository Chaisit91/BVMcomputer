import { CouponForm } from '../../../components/coupons/CouponForm'
import { createCoupon } from '../../../services/coupon.service'

export function CouponCreatePage() {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">เพิ่มโค้ดส่วนลด</h1>
        <p className="text-sm text-gray-400">ลูกค้ากรอกโค้ดนี้ในหน้าชำระเงิน ระบบจะหักส่วนลดจากยอดสินค้าให้ทันที</p>
      </div>
      <CouponForm submitLabel="เพิ่มโค้ดส่วนลด" onSave={createCoupon} />
    </main>
  )
}
