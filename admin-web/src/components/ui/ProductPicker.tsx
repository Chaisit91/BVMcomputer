import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { typed } from '../../i18n'

interface CatalogProduct {
  id: string
  name: string
  category: string
  sku?: string
  sellingPrice?: string | number
  promoPrice?: string | number | null
  stock?: number
}

/** What the storefront charges today: the promo price when there is one (same rule as checkout). */
const currentPrice = (product?: CatalogProduct) => Number(product?.promoPrice || product?.sellingPrice || 0)

// Shows the last list straight away when a form is reopened; it is still refetched
// each time, because prices and stock picked from an old list would be wrong.
let known: CatalogProduct[] | undefined
let loading: Promise<CatalogProduct[]> | undefined

/** One request for all the boxes on a form, however many there are. */
function loadProducts() {
  loading ??= api
    .get<CatalogProduct[]>('/product-options')
    .then(({ data }) => (known = data))
    .finally(() => (loading = undefined))
  return loading
}

export function ProductPicker({
  category,
  value,
  onChange,
  className,
  disabled = false,
}: {
  /** e.g. `cpus`; "a+b" offers several kinds together (the CPU cooler slot takes air and liquid coolers). */
  category: string
  value: string
  /** `price` is the product's current shop price (0 when cleared). */
  onChange: (productId: string, price: number) => void
  className?: string
  disabled?: boolean
  // Kept for backwards compatibility with existing form callers.
  selectedLabel?: string
}) {
  const [products, setProducts] = useState(known)
  const [failed, setFailed] = useState(false)
  const kinds = category.split('+').map((path) => path.replace(/s$/, '').replace('-', '_'))
  const options = (products ?? []).filter((product) => kinds.includes(product.category))
  const status = products ? 'success' : failed ? 'error' : 'loading'

  useEffect(() => {
    let cancelled = false
    loadProducts().then(
      (list) => !cancelled && setProducts(list),
      () => !cancelled && setFailed(true),
    )
    return () => {
      cancelled = true
    }
  }, [])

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
          {product.sku ? `${typed(product.name)} (${product.sku})` : typed(product.name)}
          {currentPrice(product) > 0 && ` — ฿${currentPrice(product).toLocaleString()}`}
          {product.stock === 0 && ' (สินค้าหมด)'}
        </option>
      ))}
    </select>
  )
}
