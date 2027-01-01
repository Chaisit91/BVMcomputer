import { useEffect, useMemo, useState } from 'react'
import { useConfirm } from '../../../hooks/useConfirmDialog'
import { useScheduleDelete } from '../../../hooks/usePendingDelete'
import { useInventorySort } from '../../../hooks/useInventorySort'
import { FiAlertTriangle, FiBox, FiEdit2, FiPlus, FiShield, FiTrash2, FiX, FiXCircle } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { Badge } from '../../../components/ui/Badge'
import { InventorySortSelect } from '../../../components/ui/InventorySortSelect'
import { facetValues } from '../../../lib/catalogFilters'
import { matchesSearchText } from '../../../lib/textSearch'
import { psuPowerGroup } from '../../../lib/catalogGroups'
import { SummaryCard } from '../../../components/ui/SummaryCard'
import { deletePsu, getPsus } from '../../../services/psu.service'
import type { Psu } from '../../../types/psu'
import { typed } from '../../../i18n'

type LoadStatus = 'loading' | 'error' | 'success'

function getStockStatus(stock: number): { label: string; variant: 'success' | 'warning' | 'danger' } {
  if (stock === 0) return { label: 'สินค้าหมด', variant: 'danger' }
  if (stock <= 5) return { label: 'ใกล้หมด', variant: 'warning' }
  return { label: 'พร้อมจำหน่าย', variant: 'success' }
}

interface ExtraFilterDef {
  key: string
  title: string
  getValue: (item: Psu) => string
}

const extraFilterDefs: ExtraFilterDef[] = [
  { key: 'fanSize', title: 'ขนาดพัดลม', getValue: (item) => item.specs.fanSize },
  { key: 'pcieConnector', title: 'หัว PCIe', getValue: (item) => item.specs.pcieConnector },
  { key: 'inputVoltage', title: 'Input Voltage', getValue: (item) => item.specs.inputVoltage },
  { key: 'warranty', title: 'ระยะเวลารับประกัน', getValue: (item) => item.specs.warranty },
]

function useToggleSet(initial: string[] = []) {
  const [selected, setSelected] = useState<Set<string>>(new Set(initial))
  const toggle = (value: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return next
    })
  }
  const clear = () => setSelected(new Set())
  return { selected, toggle, clear }
}

function FilterGroup({
  title,
  options,
  selected,
  onToggle,
  onRemove,
}: {
  title: string
  options: string[]
  selected: Set<string>
  onToggle: (value: string) => void
  onRemove?: () => void
}) {
  return (
    <div className="border-b border-gray-100 py-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-800">{title}</p>
        {onRemove && (
          <button type="button" onClick={onRemove} className="text-gray-300 hover:text-rose-500" aria-label="ลบตัวกรองนี้">
            <FiX size={14} />
          </button>
        )}
      </div>
      <div className="space-y-1.5">
        {options.map((option) => (
          <label key={option} className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={selected.has(option)}
              onChange={() => onToggle(option)}
              className="h-4 w-4 rounded border-gray-300 text-rose-500 focus:ring-rose-400"
            />
            {typed(option)}
          </label>
        ))}
      </div>
    </div>
  )
}

export function PsuListPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [items, setItems] = useState<Psu[]>([])
  const [search, setSearch] = useState('')
  const { sort, setSort, applySort } = useInventorySort()

  const brands = useToggleSet()
  const continuousPowers = useToggleSet()
  const certifications = useToggleSet()
  const modularities = useToggleSet()
  const formFactors = useToggleSet()

  const [addedFilterKeys, setAddedFilterKeys] = useState<string[]>([])
  const [addedSelections, setAddedSelections] = useState<Record<string, Set<string>>>({})
  const [showAddMenu, setShowAddMenu] = useState(false)
  const brandFacet = useMemo(() => facetValues(items, (item) => item.brand), [items])
  const continuousPowerFacet = useMemo(() => facetValues(items, (item) => psuPowerGroup(item.specs.continuousPower)), [items])
  const certificationFacet = useMemo(() => facetValues(items, (item) => item.specs.energyEfficient), [items])
  const modularityFacet = useMemo(() => facetValues(items, (item) => item.specs.modular), [items])
  const formFactorFacet = useMemo(() => facetValues(items, (item) => item.specs.formFactor), [items])

  useEffect(() => {
    let cancelled = false

    getPsus()
      .then((itemsResult) => {
        if (!cancelled) {
          setItems(itemsResult)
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

  const summary = useMemo(
    () => ({
      totalModels: items.length,
      totalStock: items.reduce((sum, item) => sum + item.stock, 0),
      lowStockCount: items.filter((item) => item.status === 'low_stock').length,
      outOfStockCount: items.filter((item) => item.status === 'out_of_stock').length,
    }),
    [items],
  )

  const addFilter = (key: string) => {
    setAddedFilterKeys((prev) => [...prev, key])
    setAddedSelections((prev) => ({ ...prev, [key]: new Set() }))
  }

  const removeFilter = (key: string) => {
    setAddedFilterKeys((prev) => prev.filter((item) => item !== key))
    setAddedSelections((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const toggleAddedValue = (key: string, value: string) => {
    setAddedSelections((prev) => {
      const next = new Set(prev[key] ?? [])
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return { ...prev, [key]: next }
    })
  }

  const clearAllFilters = () => {
    brands.clear()
    continuousPowers.clear()
    certifications.clear()
    modularities.clear()
    formFactors.clear()
    setAddedSelections((prev) => {
      const cleared: Record<string, Set<string>> = {}
      for (const key of Object.keys(prev)) cleared[key] = new Set()
      return cleared
    })
  }

  const confirm = useConfirm()
  const scheduleDelete = useScheduleDelete()

  const handleDelete = async (id: string) => {
    if (!(await confirm('ยืนยันการลบพาวเวอร์ซัพพลายนี้?'))) return
    const removed = items.find((item) => item.id === id)
    setItems((prev) => prev.filter((item) => item.id !== id))
    scheduleDelete('ลบพาวเวอร์ซัพพลายสำเร็จ', () => deletePsu(id), () => {
      if (removed) setItems((prev) => [...prev, removed])
    })
  }

  const availableToAdd = extraFilterDefs.filter((def) => !addedFilterKeys.includes(def.key))

  const optionsByKey = useMemo(() => {
    const map: Record<string, string[]> = {}
    for (const def of extraFilterDefs) {
      map[def.key] = Array.from(new Set(items.map(def.getValue).filter(Boolean))).sort()
    }
    return map
  }, [items])

  const visibleItems = useMemo(() => {
    return applySort(items.filter((item) => {
      const matchesSearch = matchesSearchText(search, item.name, item.sku)
      const matchesBrand = brands.selected.size === 0 || brands.selected.has(item.brand)
      const matchesPower = continuousPowers.selected.size === 0 || continuousPowers.selected.has(psuPowerGroup(item.specs.continuousPower))
      const matchesCertification = certifications.selected.size === 0 || certifications.selected.has(item.specs.energyEfficient)
      const matchesModularity = modularities.selected.size === 0 || modularities.selected.has(item.specs.modular)
      const matchesFormFactor = formFactors.selected.size === 0 || formFactors.selected.has(item.specs.formFactor)
      const matchesAdded = addedFilterKeys.every((key) => {
        const def = extraFilterDefs.find((d) => d.key === key)
        const selected = addedSelections[key] ?? new Set<string>()
        if (!def || selected.size === 0) return true
        return selected.has(def.getValue(item))
      })
      return (
        matchesSearch &&
        matchesBrand &&
        matchesPower &&
        matchesCertification &&
        matchesModularity &&
        matchesFormFactor &&
        matchesAdded
      )
    }))
  }, [
    items,
    search,
    sort,
    brands.selected,
    continuousPowers.selected,
    certifications.selected,
    modularities.selected,
    formFactors.selected,
    addedFilterKeys,
    addedSelections,
  ])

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
        <h1 className="text-xl font-bold text-gray-900">พาวเวอร์ซัพพลาย (Power Supply)</h1>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ค้นหาพาวเวอร์ซัพพลาย รุ่น หรือวัตต์..."
            className="min-w-[220px] rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
          />
          <InventorySortSelect value={sort} onChange={setSort} />
          <Link
            to="/inventory/psu/new"
            className="btn-primary"
          >
            <FiPlus size={16} />
            เพิ่มพาวเวอร์ซัพพลายใหม่
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="จำนวนรุ่นทั้งหมด" value={`${summary.totalModels} รุ่น`} icon={<FiBox />} tone="rose" />
        <SummaryCard label="คงเหลือในคลังสะสม" value={`${summary.totalStock.toLocaleString()} ชิ้น`} icon={<FiShield />} tone="emerald" />
        <SummaryCard label="สินค้าใกล้หมดระบบเตือน" value={`${summary.lowStockCount} รายการ`} icon={<FiAlertTriangle />} tone="amber" />
        <SummaryCard label="สินค้าหมดชั่วคราว" value={`${summary.outOfStockCount} รายการ`} icon={<FiXCircle />} tone="rose" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="h-fit card p-4 lg:sticky lg:top-16 lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-800">ตัวกรองสินค้า</p>
            <button type="button" onClick={clearAllFilters} className="text-xs text-rose-500 hover:underline">
              ล้างตัวกรอง
            </button>
          </div>
          <FilterGroup title="แบรนด์ (Brand)" options={brandFacet} selected={brands.selected} onToggle={brands.toggle} />
          <FilterGroup
            title="กำลังไฟ (Continuous Power)"
            options={continuousPowerFacet}
            selected={continuousPowers.selected}
            onToggle={continuousPowers.toggle}
          />
          <FilterGroup
            title="มาตรฐาน (Certification)"
            options={certificationFacet}
            selected={certifications.selected}
            onToggle={certifications.toggle}
          />
          <FilterGroup
            title="การถอดสาย (Modularity)"
            options={modularityFacet}
            selected={modularities.selected}
            onToggle={modularities.toggle}
          />
          <FilterGroup
            title="ขนาด (Form Factor)"
            options={formFactorFacet}
            selected={formFactors.selected}
            onToggle={formFactors.toggle}
          />

          {addedFilterKeys.map((key) => {
            const def = extraFilterDefs.find((item) => item.key === key)
            if (!def) return null
            return (
              <FilterGroup
                key={key}
                title={def.title}
                options={optionsByKey[key] ?? []}
                selected={addedSelections[key] ?? new Set()}
                onToggle={(value) => toggleAddedValue(key, value)}
                onRemove={() => removeFilter(key)}
              />
            )
          })}

          {availableToAdd.length > 0 && (
            <div className="pt-4">
              <button
                type="button"
                onClick={() => setShowAddMenu(true)}
                className="flex w-full items-center justify-center gap-1 rounded-full bg-rose-50 py-2 text-sm font-medium text-rose-500 hover:bg-rose-100"
              >
                <FiPlus size={14} /> เพิ่มตัวกรอง
              </button>
            </div>
          )}
        </aside>

        {showAddMenu && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => setShowAddMenu(false)}
          >
            <div onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-gray-900">เพิ่มตัวกรอง</h2>
                <button type="button" onClick={() => setShowAddMenu(false)} className="text-gray-400 hover:text-gray-600" aria-label="ปิด">
                  <FiX size={18} />
                </button>
              </div>
              {availableToAdd.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-400">เพิ่มตัวกรองครบทุกหมวดแล้ว</p>
              ) : (
                <div className="max-h-96 space-y-1.5 overflow-y-auto">
                  {availableToAdd.map((def) => (
                    <button
                      key={def.key}
                      type="button"
                      onClick={() => addFilter(def.key)}
                      className="flex w-full items-center justify-between rounded-xl border border-gray-100 px-4 py-3 text-left text-sm text-gray-700 hover:border-rose-200 hover:bg-rose-50"
                    >
                      {def.title}
                      <FiPlus size={14} className="text-rose-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-gray-800">รายการพาวเวอร์ซัพพลายทั้งหมดที่ตรงตามเงื่อนไข</h2>
          {visibleItems.length === 0 ? (
            <p className="py-12 text-center text-sm text-gray-400">ไม่พบสินค้าที่ค้นหา</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="whitespace-nowrap text-xs text-gray-400">
                    <th className="pb-3 pr-4 font-medium">รูปภาพ</th>
                    <th className="pb-3 pr-4 font-medium">ชื่อสินค้า</th>
                    <th className="pb-3 pr-4 font-medium">แบรนด์</th>
                    <th className="pb-3 pr-4 font-medium">กำลังไฟ</th>
                    <th className="pb-3 pr-4 font-medium">มาตรฐาน</th>
                    <th className="pb-3 pr-4 font-medium">การถอดสาย</th>
                    <th className="pb-3 pr-4 font-medium">ราคาเริ่มต้น</th>
                    <th className="pb-3 pr-4 font-medium">คงเหลือ</th>
                    <th className="pb-3 pr-4 font-medium">สถานะ</th>
                    <th className="pb-3 pr-4 font-medium">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {visibleItems.map((item) => (
                    <tr key={item.id} className="whitespace-nowrap hover:bg-gray-50/80">
                      <td className="py-3 pr-4">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-400">
                          <FiBox size={18} />
                        </span>
                      </td>
                      <td className="max-w-xs whitespace-normal py-3 pr-4">
                        <Link to={`/inventory/psu/${item.id}`} className="block break-words font-medium text-gray-800 hover:text-rose-500">
                          {typed(item.name)}
                        </Link>
                        <span className="text-xs text-gray-400">{item.sku}</span>
                      </td>
                      <td className="py-3 pr-4 text-gray-600">{typed(item.brand)}</td>
                      <td className="py-3 pr-4 text-gray-600">{item.specs.continuousPower}</td>
                      <td className="py-3 pr-4 text-gray-600">{item.specs.energyEfficient}</td>
                      <td className="py-3 pr-4 text-gray-600">{item.specs.modular}</td>
                      <td className="py-3 pr-4 font-medium text-gray-800">{item.sellingPrice.toLocaleString()} ฿</td>
                      <td className="py-3 pr-4 text-gray-600">{item.stock} ชิ้น</td>
                      <td className="py-3 pr-4">
                        <Badge variant={getStockStatus(item.stock).variant}>{getStockStatus(item.stock).label}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/inventory/psu/${item.id}/edit`}
                            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                            aria-label="แก้ไข"
                          >
                            <FiEdit2 size={16} />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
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
            กำลังแสดง 1-{visibleItems.length} จากทั้งหมด {summary.totalModels} รายการ
          </p>
        </div>
      </div>
    </main>
  )
}
