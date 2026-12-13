import { useEffect, useState } from 'react'
import { FiActivity, FiCheckCircle, FiRefreshCw, FiXCircle } from 'react-icons/fi'
import { aiTestService, type AiHealth } from '../../services/aiTest.service'
import { AiAnalyzeSection } from './AiAnalyzeSection'
import { AiMappingSection } from './AiMappingSection'
import { errorMessage, type LoadState } from './aiErrors'

type Tab = 'mapping' | 'analyze'

export function AiTestPage() {
  const [healthState, setHealthState] = useState<LoadState>('loading')
  const [health, setHealth] = useState<AiHealth | null>(null)
  const [healthError, setHealthError] = useState('')
  const [tab, setTab] = useState<Tab>('mapping')

  const checkHealth = async () => {
    setHealthState('loading')
    setHealthError('')
    try {
      setHealth(await aiTestService.health())
      setHealthState('success')
    } catch (error) {
      setHealthError(errorMessage(error))
      setHealthState('error')
    }
  }

  useEffect(() => { void checkHealth() }, [])

  const tabClass = (value: Tab) => `rounded-xl px-4 py-2 text-sm font-medium ${tab === value
    ? 'bg-rose-500 text-white' : 'border border-gray-200 text-gray-700 hover:bg-gray-50'}`

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><FiActivity /> ระบบตรวจความเข้ากันได้ (AI)</h1>
        <p className="mt-1 text-sm text-gray-500">
          จับคู่สินค้าในร้านกับฐานข้อมูลสเปกของระบบ AI แล้วทดลองตรวจชุดอุปกรณ์แบบเดียวกับที่ลูกค้าเห็นในหน้าอัปเกรดคอม
        </p>
      </div>

      <section className="card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {healthState === 'success' && health?.status === 'ok'
              ? <FiCheckCircle className="text-xl text-emerald-600" />
              : <FiXCircle className="text-xl text-red-500" />}
            <div>
              <p className="font-semibold text-gray-900">สถานะบริการ AI</p>
              <p className="text-sm text-gray-500">
                {healthState === 'loading' ? 'กำลังตรวจสอบ...' : healthState === 'error' ? healthError
                  : `ฐานข้อมูลสเปก ${health?.catalog_count.toLocaleString() ?? 0} รายการ`
                    + (health?.year_range ? ` · ปี ${health.year_range[0]}–${health.year_range[1]}` : '')
                    + ` · โมเดลคะแนน ${health?.model_enabled ? 'เปิด' : 'ปิด'}`}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => void checkHealth()} className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
            <FiRefreshCw /> ตรวจอีกครั้ง
          </button>
        </div>
      </section>

      <div className="flex gap-2">
        <button type="button" className={tabClass('mapping')} onClick={() => setTab('mapping')}>จับคู่สินค้ากับฐานข้อมูล AI</button>
        <button type="button" className={tabClass('analyze')} onClick={() => setTab('analyze')}>ทดลองตรวจชุดอุปกรณ์</button>
      </div>

      {tab === 'mapping' ? <AiMappingSection /> : <AiAnalyzeSection />}
    </main>
  )
}
