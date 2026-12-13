import { useCallback, useEffect, useState } from 'react'
import { FiLink, FiSearch, FiX, FiZap } from 'react-icons/fi'
import {
  aiCategoriesFor,
  aiTestService,
  shopCategories,
  shopCategoryLabels,
  type AiCategory,
  type AiPart,
  type MappingList,
  type MatchSuggestion,
  type ProductMapping,
  type ShopCategory,
} from '../../services/aiTest.service'
import { errorMessage, type LoadState } from './aiErrors'

type StatusFilter = 'all' | 'mapped' | 'unmapped'

// Picks the AI catalog part for one shop product. The search is a plain
// substring match on the AI part name, so short model codes work best.
function PartPicker({ product, onPicked, onClose }: {
  product: ProductMapping
  onPicked: (part: AiPart) => Promise<void>
  onClose: () => void
}) {
  const categories = aiCategoriesFor[product.category]
  const [category, setCategory] = useState<AiCategory>(categories[0])
  const [query, setQuery] = useState('')
  const [state, setState] = useState<LoadState>('idle')
  const [parts, setParts] = useState<AiPart[]>([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    setState('loading')
    const timer = window.setTimeout(() => {
      aiTestService.parts(category, query.trim())
        .then((result) => { if (!cancelled) { setParts(result.parts); setTotal(result.total); setState('success') } })
        .catch((e) => { if (!cancelled) { setError(errorMessage(e)); setState('error') } })
    }, 250)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [category, query])

  const pick = async (part: AiPart) => {
    setSaving(true)
    try { await onPicked(part) } catch (e) { setError(errorMessage(e)); setState('error') } finally { setSaving(false) }
  }

  return (
    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-gray-800">เลือกรุ่นในฐานข้อมูล AI ที่ตรงกับ “{product.name}”</p>
        <button type="button" onClick={onClose} className="text-gray-500 hover:text-gray-800" aria-label="ปิด"><FiX /></button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {categories.length > 1 && categories.map((c) => (
          <button key={c} type="button" onClick={() => setCategory(c)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${category === c ? 'bg-rose-500 text-white' : 'border border-gray-200 bg-white text-gray-700'}`}>
            {c.toUpperCase()}
          </button>
        ))}
        <div className="relative min-w-[220px] flex-1">
          <FiSearch className="absolute left-3 top-2.5 text-gray-400" />
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="พิมพ์รหัสรุ่น เช่น 14700K, B650, RM850x"
            className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-rose-400" />
        </div>
      </div>
      <p className="mt-2 text-xs text-gray-500">
        {state === 'loading' ? 'กำลังค้นหา...' : state === 'error' ? error : `พบ ${total} รายการ${total > parts.length ? ` · แสดง ${parts.length} แรก` : ''}`}
      </p>
      {state === 'success' && (
        <div className="mt-2 max-h-72 space-y-1 overflow-y-auto">
          {parts.map((part) => (
            <button key={part.part_id} type="button" disabled={saving} onClick={() => void pick(part)}
              className="w-full rounded-lg border border-gray-100 bg-white p-2 text-left hover:border-rose-300 disabled:opacity-50">
              <p className="text-sm text-gray-900">{part.name}</p>
              <p className="text-xs text-gray-500">{part.brand ?? 'ไม่ระบุแบรนด์'}{part.release_year ? ` · ${part.release_year}` : ''} · {part.part_id}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function AiMappingSection() {
  const [category, setCategory] = useState<ShopCategory | ''>('')
  const [status, setStatus] = useState<StatusFilter>('unmapped')
  const [listState, setListState] = useState<LoadState>('loading')
  const [list, setList] = useState<MappingList | null>(null)
  const [listError, setListError] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [suggestState, setSuggestState] = useState<LoadState>('idle')
  const [suggestError, setSuggestError] = useState('')
  const [suggestResult, setSuggestResult] = useState<{ checked: number; applied: number; suggestions: MatchSuggestion[] } | null>(null)

  const load = useCallback(async () => {
    setListState('loading')
    try {
      setList(await aiTestService.mappings(category || undefined, status))
      setListState('success')
    } catch (error) {
      setListError(errorMessage(error))
      setListState('error')
    }
  }, [category, status])

  useEffect(() => { void load() }, [load])

  const save = async (product: ProductMapping, aiCatalogId: string | null) => {
    const saved = await aiTestService.setMapping(product.id, aiCatalogId)
    setList((current) => current && {
      ...current,
      items: current.items.map((item) => item.id === product.id ? { ...item, aiCatalogId: saved.aiCatalogId, aiName: saved.aiName } : item),
    })
    setEditing(null)
  }

  const runSuggest = async () => {
    setSuggestState('loading')
    setSuggestError('')
    try {
      setSuggestResult(await aiTestService.suggest(true, category || undefined))
      setSuggestState('success')
      void load()
    } catch (error) {
      setSuggestError(errorMessage(error))
      setSuggestState('error')
    }
  }

  const confirmSuggestion = async (suggestion: MatchSuggestion) => {
    try {
      await aiTestService.setMapping(suggestion.productId, suggestion.aiCatalogId)
      setSuggestResult((current) => current && {
        ...current,
        suggestions: current.suggestions.map((s) => s.productId === suggestion.productId ? { ...s, applied: true } : s),
      })
      void load()
    } catch (error) {
      setSuggestError(errorMessage(error))
      setSuggestState('error')
    }
  }

  const pending = suggestResult?.suggestions.filter((s) => !s.applied) ?? []

  return (
    <div className="space-y-5">
      <section className="card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold text-gray-900">จับคู่อัตโนมัติจากชื่อรุ่น</h2>
            <p className="mt-1 max-w-2xl text-sm text-gray-500">
              บันทึกให้ทันทีเฉพาะคู่ที่รหัสรุ่นตรงกันทุกตัว ส่วนคู่ที่ใกล้เคียง (เช่น รุ่น PRO / X3D / OC) จะแสดงให้ตรวจและกดยืนยันเอง
              เพราะถ้าจับผิดรุ่น ผลตรวจความเข้ากันได้ก็จะผิด
            </p>
          </div>
          <button type="button" disabled={suggestState === 'loading'} onClick={() => void runSuggest()}
            className="flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2 text-sm font-medium text-white hover:bg-rose-600 disabled:opacity-50">
            <FiZap /> {suggestState === 'loading' ? 'กำลังจับคู่...' : 'จับคู่สินค้าที่ยังไม่จับคู่'}
          </button>
        </div>
        {suggestState === 'error' && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{suggestError}</p>}
        {suggestResult && (
          <div className="mt-4 space-y-2">
            <p className="text-sm text-gray-700">
              ตรวจ {suggestResult.checked} รายการ · บันทึกอัตโนมัติ {suggestResult.applied} · รอยืนยัน {pending.length}
              · ไม่พบรุ่นที่ใกล้เคียง {suggestResult.checked - suggestResult.suggestions.length}
            </p>
            {pending.map((s) => (
              <div key={s.productId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
                <div className="min-w-0">
                  <p className="text-gray-900">{s.productName} <span className="text-xs text-gray-500">({shopCategoryLabels[s.category]})</span></p>
                  <p className="text-xs text-gray-600">→ {s.aiName} · ความคล้าย {Math.round(s.score * 100)}%</p>
                </div>
                <button type="button" onClick={() => void confirmSuggestion(s)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100">
                  ยืนยันว่าเป็นรุ่นเดียวกัน
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-gray-900">สินค้าในร้าน</h2>
          <div className="flex flex-wrap gap-2">
            <select value={category} onChange={(e) => setCategory(e.target.value as ShopCategory | '')}
              className="rounded-xl border border-gray-200 px-3 py-2 text-sm">
              <option value="">ทุกหมวด</option>
              {shopCategories.map((c) => <option key={c} value={c}>{shopCategoryLabels[c]}</option>)}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}
              className="rounded-xl border border-gray-200 px-3 py-2 text-sm">
              <option value="unmapped">ยังไม่จับคู่</option>
              <option value="mapped">จับคู่แล้ว</option>
              <option value="all">ทั้งหมด</option>
            </select>
          </div>
        </div>
        {list && listState === 'success' && (
          <p className="mt-2 text-sm text-gray-500">
            แสดง {list.counts.total} รายการ · จับคู่แล้ว {list.counts.mapped}
            {list.counts.stale > 0 && <span className="text-red-600"> · รหัสที่ไม่อยู่ในฐานข้อมูล AI แล้ว {list.counts.stale}</span>}
          </p>
        )}
        {listState === 'loading' && <p className="mt-3 text-sm text-gray-500">กำลังโหลด...</p>}
        {listState === 'error' && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{listError}</p>}
        {listState === 'success' && list && (
          <div className="mt-3 divide-y divide-gray-100">
            {list.items.length === 0 && <p className="py-4 text-sm text-gray-500">ไม่มีสินค้าในเงื่อนไขนี้</p>}
            {list.items.map((item) => (
              <div key={item.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">
                      {item.name} <span className="text-xs font-normal text-gray-500">{shopCategoryLabels[item.category]} · {item.sku}</span>
                    </p>
                    <p className={`mt-0.5 flex items-center gap-1 text-xs ${!item.aiCatalogId ? 'text-gray-400' : item.aiName ? 'text-emerald-700' : 'text-red-600'}`}>
                      <FiLink />
                      {!item.aiCatalogId ? 'ยังไม่จับคู่ — AI ตรวจสินค้านี้ไม่ได้'
                        : item.aiName ?? `รหัส ${item.aiCatalogId} ไม่อยู่ในฐานข้อมูล AI แล้ว ต้องจับคู่ใหม่`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setEditing(editing === item.id ? null : item.id)}
                      className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50">
                      {item.aiCatalogId ? 'เปลี่ยน' : 'จับคู่'}
                    </button>
                    {item.aiCatalogId && (
                      <button type="button" onClick={() => void save(item, null)}
                        className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50">ล้าง</button>
                    )}
                  </div>
                </div>
                {editing === item.id && (
                  <PartPicker product={item} onClose={() => setEditing(null)} onPicked={(part) => save(item, part.part_id)} />
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
