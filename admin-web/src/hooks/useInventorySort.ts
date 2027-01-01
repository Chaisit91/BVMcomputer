import { useState } from 'react'

export type InventorySort = 'newest' | 'price_asc' | 'price_desc' | 'stock_asc' | 'stock_desc'

interface Priced {
  sellingPrice: number
  promoPrice?: number | null
  /** Only on types whose promoPrice is always filled in. */
  promoEnabled?: boolean
  stock: number
}

/** What a customer pays today. */
const priceNow = (row: Priced) => (row.promoEnabled === false ? row.sellingPrice : (row.promoPrice ?? row.sellingPrice))

/** The ราคา/คงเหลือ sort dropdown shared by every inventory list page. */
export function useInventorySort(initial: InventorySort = 'newest') {
  const [sort, setSort] = useState<InventorySort>(initial)

  const applySort = <T extends Priced>(rows: T[]): T[] => {
    if (sort === 'newest') return rows
    const sorted = [...rows]
    if (sort === 'price_asc') sorted.sort((a, b) => priceNow(a) - priceNow(b))
    if (sort === 'price_desc') sorted.sort((a, b) => priceNow(b) - priceNow(a))
    if (sort === 'stock_asc') sorted.sort((a, b) => a.stock - b.stock)
    if (sort === 'stock_desc') sorted.sort((a, b) => b.stock - a.stock)
    return sorted
  }

  return { sort, setSort, applySort }
}
