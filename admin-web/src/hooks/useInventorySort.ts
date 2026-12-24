import { useState } from 'react'

export type InventorySort = 'newest' | 'price_asc' | 'price_desc' | 'stock_asc' | 'stock_desc'

/** The ราคา/คงเหลือ sort dropdown shared by every inventory list page. */
export function useInventorySort(initial: InventorySort = 'newest') {
  const [sort, setSort] = useState<InventorySort>(initial)

  const applySort = <T extends { sellingPrice: number; stock: number }>(rows: T[]): T[] => {
    if (sort === 'newest') return rows
    const sorted = [...rows]
    if (sort === 'price_asc') sorted.sort((a, b) => a.sellingPrice - b.sellingPrice)
    if (sort === 'price_desc') sorted.sort((a, b) => b.sellingPrice - a.sellingPrice)
    if (sort === 'stock_asc') sorted.sort((a, b) => a.stock - b.stock)
    if (sort === 'stock_desc') sorted.sort((a, b) => b.stock - a.stock)
    return sorted
  }

  return { sort, setSort, applySort }
}
