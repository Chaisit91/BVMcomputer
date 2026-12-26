import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiAlertCircle, FiCheckCircle, FiFlag, FiPackage, FiPlus } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { PromoSetCard } from '../../../components/inventory/promo-sets/PromoSetCard'
import { SummaryCard } from '../../../components/ui/SummaryCard'
import { matchesSearchText } from '../../../lib/textSearch'
import { getPromoSets } from '../../../services/promoSet.service'
import type { PromoSet, PromoSetStatus } from '../../../types/promoSet'

type LoadStatus = 'loading' | 'error' | 'success'
// Hundreds of cards with pictures drawn at once made scrolling stutter.
const BATCH = 24
type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'stock_desc'

const statusOptions: { value: PromoSetStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'ทั้งหมด' },
  { value: 'active', label: 'กำลังขาย' },
  { value: 'inactive', label: 'ปิดการขาย' },
  { value: 'preorder', label: 'พรีออเดอร์' },
  { value: 'low_stock', label: 'สต็อกน้อย' },
  { value: 'out_of_stock', label: 'หมดสต็อก' },
  { value: 'discontinued', label: 'เลิกขาย' },
]

const sortOptions: { value: SortOption; label: string }[] = [
  { value: 'newest', label: 'อัปเดตล่าสุด' },
  { value: 'price_asc', label: 'ราคาต่ำ-สูง' },
  { value: 'price_desc', label: 'ราคาสูง-ต่ำ' },
  { value: 'stock_desc', label: 'คงเหลือมากสุด' },
]

export function PromoSetListPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [sets, setSets] = useState<PromoSet[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<PromoSetStatus | 'all'>('all')
  const [sort, setSort] = useState<SortOption>('newest')
  const [shown, setShown] = useState(BATCH)

  // Adds the next cards shortly before the end of the list is reached.
  const endOfList = useCallback((node: HTMLDivElement | null) => {
    if (!node) return
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setShown((count) => count + BATCH),
      { rootMargin: '800px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false

    getPromoSets()
      .then((result) => {
        if (!cancelled) {
          setSets(result)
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

  // No backend /summary endpoint exists — derive counts client-side from the
  // fetched list, same pattern as DesktopPcListPage.
  const summary = useMemo(
    () => ({
      total: sets.length,
      selling: sets.filter((s) => s.status === 'active').length,
      lowStock: sets.filter((s) => s.status === 'low_stock').length,
      discontinued: sets.filter((s) => s.status === 'discontinued').length,
    }),
    [sets],
  )

  const visibleSets = useMemo(() => {
    const filtered = sets.filter((set) => {
      const matchesStatus = statusFilter === 'all' || set.status === statusFilter
      const matchesSearch = matchesSearchText(search, set.name, set.code)
      return matchesStatus && matchesSearch
    })

    const sorted = [...filtered]
    if (sort === 'price_asc') sorted.sort((a, b) => a.promoPrice - b.promoPrice)
    if (sort === 'price_desc') sorted.sort((a, b) => b.promoPrice - a.promoPrice)
    if (sort === 'stock_desc') sorted.sort((a, b) => b.stock - a.stock)
    return sorted
  }, [sets, search, statusFilter, sort])

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-rose-500">
        โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">คอมพิวเตอร์เซ็ตโปรโมชั่น</h1>
          <p className="text-sm text-gray-400">จัดการเซ็ตคอมโปรโมชั่นและส่วนลดทั้งหมดในระบบ</p>
        </div>
        <Link
          to="/inventory/promo-sets/new"
          className="btn-primary"
        >
          <FiPlus size={16} />
          เพิ่มเซ็ตใหม่
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="เซ็ตทั้งหมด" value={`${summary.total} เซ็ต`} icon={<FiPackage />} tone="rose" />
        <SummaryCard label="กำลังขาย" value={`${summary.selling} เซ็ต`} icon={<FiCheckCircle />} tone="emerald" />
        <SummaryCard label="สต็อกน้อย" value={`${summary.lowStock} เซ็ต`} icon={<FiAlertCircle />} tone="amber" />
        <SummaryCard label="เลิกขาย" value={`${summary.discontinued} เซ็ต`} icon={<FiFlag />} tone="gray" />
      </div>

      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ค้นหาด้วยชื่อหรือรหัสเซ็ต..."
            className="min-w-[200px] flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
          />
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as PromoSetStatus | 'all')}
            className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none focus:border-rose-400"
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                สถานะ: {option.label}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortOption)}
            className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none focus:border-rose-400"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                เรียงตาม: {option.label}
              </option>
            ))}
          </select>
        </div>

        {visibleSets.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">ไม่พบเซ็ตที่ค้นหา</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleSets.slice(0, shown).map((set) => (
              <PromoSetCard key={set.id} set={set} />
            ))}
          </div>
        )}
        {/* The key makes a new marker after each batch, so it is checked again while still in view. */}
        {shown < visibleSets.length && <div key={shown} ref={endOfList} className="h-px" />}
      </div>
    </main>
  )
}
