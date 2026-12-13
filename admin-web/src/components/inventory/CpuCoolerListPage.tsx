import { useEffect, useMemo, useState } from 'react'
import { FiBox, FiCheckCircle, FiEdit2, FiPlus, FiSlash, FiTrash2 } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { Badge } from '../ui/Badge'
import { SummaryCard } from '../ui/SummaryCard'
import { useConfirm } from '../../hooks/useConfirmDialog'
import { useScheduleDelete } from '../../hooks/usePendingDelete'
import { matchesSearchText } from '../../lib/textSearch'

// The inventory list for a CPU-cooler category (ซิงค์ลม, ชุดน้ำ): search, sort,
// sidebar filters and a table, laid out like the other inventory lists. Each
// filter/column reads a spec value; a filter with `multi` splits the value into
// lines, so a cooler listing several CPU sockets matches each of them.

export interface CpuCoolerRow {
  id: string
  sku: string
  name: string
  brand: string
  sellingPrice: number
  stock: number
  specs: Record<string, string>
}

interface FilterDef {
  key: string
  title: string
  multi?: boolean
}

interface ColumnDef {
  title: string
  value: (row: CpuCoolerRow) => string
}

export interface CpuCoolerListConfig {
  title: string
  /** Thai noun for messages, e.g. "ซิงค์ลม". */
  noun: string
  basePath: string
  load: () => Promise<CpuCoolerRow[]>
  remove: (id: string) => Promise<void>
  filters: FilterDef[]
  columns: ColumnDef[]
}

const LOW_STOCK_THRESHOLD = 5

function getStockStatus(stock: number): { label: string; variant: 'success' | 'warning' | 'danger' } {
  if (stock === 0) return { label: 'สินค้าหมด', variant: 'danger' }
  if (stock <= LOW_STOCK_THRESHOLD) return { label: 'ใกล้หมด', variant: 'warning' }
  return { label: 'พร้อมจำหน่าย', variant: 'success' }
}

/** The values of a spec for filtering: one per line when `multi`. */
function valuesOf(row: CpuCoolerRow, filter: FilterDef): string[] {
  const raw = filter.key === 'brand' ? row.brand : row.specs[filter.key] ?? ''
  const parts = filter.multi ? raw.split(/\n+/) : [raw]
  return parts.map((part) => part.trim()).filter(Boolean)
}

/** Several lines shown in one table cell, e.g. "AM4, AM5, LGA1700". */
export const oneLine = (value: string | undefined) => (value ?? '').split(/\n+/).map((v) => v.trim()).filter(Boolean).join(', ')

export function CpuCoolerListPage({ config }: { config: CpuCoolerListConfig }) {
  const [status, setStatus] = useState<'loading' | 'error' | 'success'>('loading')
  const [rows, setRows] = useState<CpuCoolerRow[]>([])
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc' | 'stock_desc'>('newest')
  const [selected, setSelected] = useState<Record<string, Set<string>>>({})

  useEffect(() => {
    let cancelled = false
    config
      .load()
      .then((result) => {
        if (cancelled) return
        setRows(result)
        setStatus('success')
      })
      .catch(() => !cancelled && setStatus('error'))
    return () => {
      cancelled = true
    }
  }, [config])

  const facets = useMemo(
    () =>
      Object.fromEntries(
        config.filters.map((filter) => [
          filter.key,
          [...new Set(rows.flatMap((row) => valuesOf(row, filter)))].sort((a, b) => a.localeCompare(b)),
        ]),
      ),
    [rows, config.filters],
  )

  const toggle = (key: string, value: string) =>
    setSelected((prev) => {
      const next = new Set(prev[key] ?? [])
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return { ...prev, [key]: next }
    })

  const summary = useMemo(
    () => ({
      totalModels: rows.length,
      totalStock: rows.reduce((sum, row) => sum + row.stock, 0),
      lowStock: rows.filter((row) => row.stock > 0 && row.stock <= LOW_STOCK_THRESHOLD).length,
      outOfStock: rows.filter((row) => row.stock === 0).length,
    }),
    [rows],
  )

  const confirm = useConfirm()
  const scheduleDelete = useScheduleDelete()

  const handleDelete = async (id: string) => {
    if (!(await confirm(`ยืนยันการลบ${config.noun}นี้?`))) return
    const removed = rows.find((row) => row.id === id)
    setRows((prev) => prev.filter((row) => row.id !== id))
    scheduleDelete(`ลบ${config.noun}สำเร็จ`, () => config.remove(id), () => {
      if (removed) setRows((prev) => [...prev, removed])
    })
  }

  const visible = useMemo(() => {
    const filtered = rows.filter(
      (row) =>
        matchesSearchText(search, row.name, row.sku) &&
        config.filters.every((filter) => {
          const chosen = selected[filter.key]
          return !chosen?.size || valuesOf(row, filter).some((value) => chosen.has(value))
        }),
    )
    if (sort === 'price_asc') filtered.sort((a, b) => a.sellingPrice - b.sellingPrice)
    if (sort === 'price_desc') filtered.sort((a, b) => b.sellingPrice - a.sellingPrice)
    if (sort === 'stock_desc') filtered.sort((a, b) => b.stock - a.stock)
    return filtered
  }, [rows, search, sort, selected, config.filters])

  if (status === 'loading') {
    return <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
  }
  if (status === 'error') {
    return <div className="flex min-h-screen items-center justify-center text-sm text-rose-500">โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่</div>
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-gray-900">{config.title}</h1>
        <Link to={`${config.basePath}/new`} className="btn-primary">
          <FiPlus size={16} />
          เพิ่มสินค้าใหม่
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="จำนวนแบบรุ่นทั้งหมด" value={`${summary.totalModels} รุ่น`} icon={<FiBox />} tone="rose" />
        <SummaryCard label="คงเหลือทั้งหมด" value={`${summary.totalStock} ชิ้น`} icon={<FiCheckCircle />} tone="emerald" />
        <SummaryCard label="สินค้าใกล้หมดสต็อก" value={`${summary.lowStock} รายการ`} icon={<FiPlus />} tone="amber" />
        <SummaryCard label="สินค้าที่หมดสต็อก" value={`${summary.outOfStock} รายการ`} icon={<FiSlash />} tone="gray" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={`ค้นหา${config.noun} รุ่น หรือ ID...`}
          className="min-w-[220px] flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
        />
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as typeof sort)}
          className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none focus:border-rose-400"
        >
          <option value="newest">เรียงตาม: ล่าสุด</option>
          <option value="price_asc">ราคาต่ำ-สูง</option>
          <option value="price_desc">ราคาสูง-ต่ำ</option>
          <option value="stock_desc">คงเหลือมากสุด</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="h-fit card p-4 lg:sticky lg:top-16 lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-800">ตัวกรองสินค้า</p>
            <button type="button" onClick={() => setSelected({})} className="text-xs text-rose-500 hover:underline">
              ล้างตัวกรอง
            </button>
          </div>
          {config.filters.map((filter) => (
            <div key={filter.key} className="border-b border-gray-100 py-4">
              <p className="mb-2 text-sm font-semibold text-gray-800">{filter.title}</p>
              <div className="space-y-1.5">
                {facets[filter.key]?.map((option) => (
                  <label key={option} className="flex items-center gap-2 text-sm text-gray-600">
                    <input
                      type="checkbox"
                      checked={selected[filter.key]?.has(option) ?? false}
                      onChange={() => toggle(filter.key, option)}
                      className="h-4 w-4 rounded border-gray-300 text-rose-500 focus:ring-rose-400"
                    />
                    {option}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </aside>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-gray-800">รายการ{config.noun}ทั้งหมด</h2>
          {visible.length === 0 ? (
            <p className="py-12 text-center text-sm text-gray-400">ไม่พบสินค้าที่ค้นหา</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="whitespace-nowrap text-xs text-gray-400">
                    <th className="pb-3 pr-4 font-medium">รหัส</th>
                    <th className="pb-3 pr-4 font-medium">ชื่อสินค้า</th>
                    <th className="pb-3 pr-4 font-medium">แบรนด์</th>
                    {config.columns.map((column) => (
                      <th key={column.title} className="pb-3 pr-4 font-medium">
                        {column.title}
                      </th>
                    ))}
                    <th className="pb-3 pr-4 font-medium">ราคาเริ่มต้น</th>
                    <th className="pb-3 pr-4 font-medium">คงเหลือ</th>
                    <th className="pb-3 pr-4 font-medium">สถานะ</th>
                    <th className="pb-3 pr-4 font-medium">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {visible.map((row) => (
                    <tr key={row.id} className="whitespace-nowrap hover:bg-gray-50/80">
                      <td className="py-3 pr-4 font-medium text-gray-800">{row.sku}</td>
                      <td className="max-w-xs truncate py-3 pr-4">
                        <Link to={`${config.basePath}/${row.id}`} className="text-gray-800 hover:text-rose-500">
                          {row.name}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 text-gray-600">{row.brand}</td>
                      {config.columns.map((column) => (
                        <td key={column.title} className="max-w-[16rem] truncate py-3 pr-4 text-gray-600">
                          {column.value(row)}
                        </td>
                      ))}
                      <td className="py-3 pr-4 font-medium text-gray-800">{row.sellingPrice.toLocaleString()} ฿</td>
                      <td className="py-3 pr-4 text-gray-600">{row.stock} ชิ้น</td>
                      <td className="py-3 pr-4">
                        <Badge variant={getStockStatus(row.stock).variant}>{getStockStatus(row.stock).label}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`${config.basePath}/${row.id}/edit`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                            aria-label="แก้ไข"
                          >
                            <FiEdit2 size={16} />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(row.id)}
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
            กำลังแสดง 1-{visible.length} จากทั้งหมด {summary.totalModels} รายการ
          </p>
        </div>
      </div>
    </main>
  )
}
