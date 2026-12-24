import type { InventorySort } from '../../hooks/useInventorySort'

interface InventorySortSelectProps {
  value: InventorySort
  onChange: (value: InventorySort) => void
}

/** เรียงตาม ราคา/คงเหลือ dropdown, shared by every inventory list page. */
export function InventorySortSelect({ value, onChange }: InventorySortSelectProps) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value as InventorySort)}
      className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none focus:border-rose-400"
    >
      <option value="newest">เรียงตาม: ล่าสุด</option>
      <option value="price_asc">ราคา: ต่ำ-สูง</option>
      <option value="price_desc">ราคา: สูง-ต่ำ</option>
      <option value="stock_asc">คงเหลือ: น้อย-มาก</option>
      <option value="stock_desc">คงเหลือ: มาก-น้อย</option>
    </select>
  )
}
