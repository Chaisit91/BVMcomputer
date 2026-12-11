const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-default disabled:text-gray-500'

const badgeOptions = [
  { value: '', label: 'ไม่มีป้าย' },
  { value: 'sale', label: 'ลดราคา (sale)' },
  { value: 'bestseller', label: 'สินค้าขายดี (bestseller)' },
  { value: 'new', label: 'สินค้าใหม่ (new)' },
  { value: 'hot', label: 'มาแรง (hot)' },
]

// Drives frontendweb's per-product badge, the homepage "สินค้ายอดนิยม"
// feed (bestseller/hot), "ดีลพิเศษ" (sale), and the cart-drawer
// recommendations pool (isRecommended) — shared across every category's
// FormFields since the underlying Product.badge/isRecommended fields aren't
// category-specific.
//
// ponytail: `register` is untyped (not generic over each category's own
// FormValues) — every FormFields component already has one in scope, so this
// avoids threading watch/setValue through the ones (Gpu) that don't
// otherwise need them, at the cost of losing field-name type-checking for
// just these two fields.
export function MerchandisingFields({ register, readOnly = false }: { register: any; readOnly?: boolean }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-sm font-semibold text-gray-800">การตลาดหน้าร้าน (Storefront Merchandising)</h2>
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700">ป้ายกำกับสินค้า</label>
          <select disabled={readOnly} className={inputClass} {...register('badge')}>
            {badgeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" disabled={readOnly} {...register('isRecommended')} />
          แนะนำสินค้านี้ (ขึ้นในรายการแนะนำตอนลูกค้าเพิ่มสินค้าลงตะกร้า)
        </label>
      </div>
    </section>
  )
}
