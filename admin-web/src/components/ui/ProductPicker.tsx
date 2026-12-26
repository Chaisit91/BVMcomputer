import { useEffect, useState } from 'react'
import { api } from '../../lib/api'

interface CatalogProduct {
  id: string
  name: string
  sku?: string
  sellingPrice?: string | number
  promoPrice?: string | number | null
  stock?: number
}

/** What the storefront charges today: the promo price when there is one (same rule as checkout). */
const currentPrice = (product?: CatalogProduct) => Number(product?.promoPrice || product?.sellingPrice || 0)

// Shows the last list straight away when a form is reopened; it is still refetched
// each time, because prices and stock picked from an old list would be wrong.
const cache = new Map<string, CatalogProduct[]>()

export function ProductPicker({
  category,
  value,
  onChange,
  className,
  disabled = false,
}: {
  category: string
  value: string
  /** `price` is the product's current shop price (0 when cleared). */
  onChange: (productId: string, price: number) => void
  className?: string
  disabled?: boolean
  // Kept for backwards compatibility with existing form callers.
  selectedLabel?: string
}) {
  const [options, setOptions] = useState<CatalogProduct[]>(cache.get(category) ?? [])
  const [status, setStatus] = useState<'loading' | 'error' | 'success'>(cache.has(category) ? 'success' : 'loading')

  useEffect(() => {
    const cached = cache.get(category)
    if (cached) {
      setOptions(cached)
      setStatus('success')
    }

    let cancelled = false
    // "a+b" lists the products of several categories together (e.g. the CPU cooler
    // slot takes air and liquid coolers).
    Promise.all(category.split('+').map((path) => api.get<CatalogProduct[]>(`/${path}`).then((res) => res.data)))
      .then((lists) => {
        if (cancelled) return
        const products = lists.flat()
        cache.set(category, products)
        setOptions(products)
        setStatus('success')
      })
      .catch(() => {
        if (!cancelled && !cached) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [category])

  if (status === 'error') {
    return <p className="text-xs text-red-500">โหลดรายการสินค้าไม่สำเร็จ กรุณาลองใหม่</p>
  }

  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value, currentPrice(options.find((product) => product.id === event.target.value)))}
      disabled={disabled || status === 'loading'}
      className={className}
    >
      <option value="">{status === 'loading' ? 'กำลังโหลดสินค้า...' : '-- เลือกสินค้า --'}</option>
      {options.map((product) => (
        <option key={product.id} value={product.id}>
          {product.sku ? `${product.name} (${product.sku})` : product.name}
          {currentPrice(product) > 0 && ` — ฿${currentPrice(product).toLocaleString()}`}
          {product.stock === 0 && ' (สินค้าหมด)'}
        </option>
      ))}
    </select>
  )
}
