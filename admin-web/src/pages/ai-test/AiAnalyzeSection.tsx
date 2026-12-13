import { useEffect, useMemo, useState } from 'react'
import { FiPlay } from 'react-icons/fi'
import {
  aiTestService,
  shopCategories,
  shopCategoryLabels,
  type AnalysisResult,
  type ProductMapping,
  type ShopCategory,
} from '../../services/aiTest.service'
import { errorMessage, type LoadState } from './aiErrors'

// Same usage options as the storefront's upgrade form (frontendweb UpgradeSpecForm).
const usageOptions = ['เล่นเกม (Gaming)', 'ทำงาน (Work)', 'สตรีมมิ่ง (Streaming)', 'ตัดต่อ/กราฟิก (Creator)', 'ใช้งานทั่วไป (General)']

const statusStyle: Record<string, string> = {
  compatible: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  incompatible: 'bg-red-50 text-red-700',
}
const statusLabel: Record<string, string> = { compatible: 'ผ่าน', warning: 'ต้องตรวจเพิ่ม', incompatible: 'ใช้ร่วมกันไม่ได้' }

export function AiAnalyzeSection() {
  const [products, setProducts] = useState<ProductMapping[]>([])
  const [productsState, setProductsState] = useState<LoadState>('loading')
  const [productsError, setProductsError] = useState('')
  const [selection, setSelection] = useState<Partial<Record<ShopCategory, string>>>({})
  const [usage, setUsage] = useState(usageOptions[0])
  const [state, setState] = useState<LoadState>('idle')
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    aiTestService.mappings(undefined, 'mapped')
      .then((list) => { setProducts(list.items.filter((p) => p.aiName)); setProductsState('success') })
      .catch((e) => { setProductsError(errorMessage(e)); setProductsState('error') })
  }, [])

  const byCategory = useMemo(() => {
    const groups = new Map<ShopCategory, ProductMapping[]>()
    for (const p of products) groups.set(p.category, [...(groups.get(p.category) ?? []), p])
    return groups
  }, [products])

  const run = async () => {
    setState('loading')
    setError('')
    try {
      setResult(await aiTestService.analyze(selection, usage))
      setState('success')
    } catch (e) {
      setError(errorMessage(e))
      setState('error')
    }
  }

  const chosen = Object.values(selection).filter(Boolean).length

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,1.2fr)]">
      <section className="card h-fit p-5 shadow-sm">
        <h2 className="font-semibold text-gray-900">เลือกชุดอุปกรณ์</h2>
        <p className="mt-1 text-xs text-gray-500">แสดงเฉพาะสินค้าที่จับคู่กับฐานข้อมูล AI แล้ว</p>
        {productsState === 'loading' && <p className="mt-3 text-sm text-gray-500">กำลังโหลดสินค้า...</p>}
        {productsState === 'error' && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{productsError}</p>}
        {productsState === 'success' && (
          <div className="mt-4 space-y-3">
            {shopCategories.map((category) => {
              const options = byCategory.get(category) ?? []
              return (
                <label key={category} className="block text-sm">
                  <span className="font-medium text-gray-700">{shopCategoryLabels[category]}</span>
                  <select value={selection[category] ?? ''} disabled={options.length === 0}
                    onChange={(e) => setSelection((s) => ({ ...s, [category]: e.target.value || undefined }))}
                    className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm disabled:bg-gray-50 disabled:text-gray-400">
                    <option value="">{options.length ? '— ไม่เลือก —' : 'ยังไม่มีสินค้าที่จับคู่แล้ว'}</option>
                    {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
              )
            })}
            <label className="block text-sm">
              <span className="font-medium text-gray-700">จุดประสงค์การใช้งาน</span>
              <select value={usage} onChange={(e) => setUsage(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm">
                {usageOptions.map((u) => <option key={u}>{u}</option>)}
              </select>
            </label>
            <button type="button" disabled={chosen === 0 || state === 'loading'} onClick={() => void run()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-600 disabled:opacity-50">
              <FiPlay /> {state === 'loading' ? 'กำลังตรวจ...' : `ตรวจชุดนี้ (${chosen} ชิ้น)`}
            </button>
          </div>
        )}
      </section>

      <section className="card h-fit p-5 shadow-sm">
        <h2 className="font-semibold text-gray-900">ผลตรวจ (แบบที่ลูกค้าเห็น)</h2>
        {state === 'idle' && <p className="mt-3 text-sm text-gray-500">เลือกอุปกรณ์อย่างน้อย 1 ชิ้น แล้วกดตรวจ</p>}
        {state === 'error' && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {state === 'success' && result && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-lg font-semibold text-gray-900">{result.score}/{result.maxScore}</p>
              <p className="mt-1 text-sm text-gray-700">{result.insight}</p>
            </div>
            <div className="space-y-2">
              {result.checks.length === 0 && <p className="text-sm text-gray-500">ยังไม่มีข้อที่ตรวจได้ ลองเลือกอุปกรณ์เพิ่ม</p>}
              {result.checks.map((check) => (
                <div key={check.id} className="rounded-xl border border-gray-100 p-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className={`rounded px-2 py-0.5 text-xs font-medium ${statusStyle[check.status]}`}>{statusLabel[check.status]}</span>
                    <span className="font-medium text-gray-900">{check.title}</span>
                  </div>
                  {check.detail && <p className="mt-1 text-gray-600">{check.detail}</p>}
                  {check.fix && <p className="mt-1 text-xs text-gray-500">แนะนำ: {check.fix}</p>}
                </div>
              ))}
            </div>
            {result.recommendations.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-gray-800">สินค้าที่ระบบแนะนำ</h3>
                <div className="mt-2 space-y-2">
                  {result.recommendations.map((r) => (
                    <div key={`${r.tier}-${r.category}`} className="rounded-xl border border-gray-100 p-3 text-sm">
                      <p className="text-xs text-gray-500">{shopCategoryLabels[r.category]} · {r.label}</p>
                      <p className="font-medium text-gray-900">{r.product.name}</p>
                      <p className="text-xs text-gray-500">{r.product.price.toLocaleString()} บาท · {r.reasons.join(' · ')}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
