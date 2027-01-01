import { useEffect, useMemo, useState } from 'react'
import { FiCheckCircle, FiClipboard, FiClock, FiPlus, FiTruck } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { CustomBuildTable } from '../../../components/inventory/custom-build/CustomBuildTable'
import { SummaryCard } from '../../../components/ui/SummaryCard'
import { stageGroup, stageGroupLabels, type StageGroup } from '../../../lib/requestStage'
import { matchesSearchText } from '../../../lib/textSearch'
import { useConfirm } from '../../../hooks/useConfirmDialog'
import { deleteCustomBuild, getCustomBuilds } from '../../../services/customBuild.service'
import { buildStage, type CustomBuild } from '../../../types/customBuild'
import { typed } from '../../../i18n'

type LoadStatus = 'loading' | 'error' | 'success'

const stageOptions: { value: StageGroup | 'all'; label: string }[] = [
  { value: 'all', label: 'ทุกขั้นตอน' },
  ...(Object.keys(stageGroupLabels) as StageGroup[]).map((value) => ({ value, label: stageGroupLabels[value] })),
]

export function CustomBuildPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [builds, setBuilds] = useState<CustomBuild[]>([])
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState<StageGroup | 'all'>('all')
  const confirm = useConfirm()

  const handleDelete = async (build: CustomBuild) => {
    if (!(await confirm(`ยืนยันการลบรายการจัดสเปคของ ${typed(build.customer)}?`))) return
    await deleteCustomBuild(build.id)
    setBuilds((rows) => rows.filter((row) => row.id !== build.id))
  }

  useEffect(() => {
    let cancelled = false

    getCustomBuilds()
      .then((result) => {
        if (!cancelled) {
          setBuilds(result)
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

  const summary = useMemo(() => {
    const count: Record<StageGroup, number> = { staff: 0, customer: 0, paid: 0, delivered: 0, cancelled: 0 }
    for (const row of builds) count[stageGroup(buildStage(row))] += 1
    return count
  }, [builds])

  const filteredBuilds = useMemo(() => {
    return builds.filter((build) => {
      const matchesStage = stageFilter === 'all' || stageGroup(buildStage(build)) === stageFilter
      const matchesSearch = matchesSearchText(search, build.customer, build.orderNo)
      return matchesStage && matchesSearch
    })
  }, [builds, search, stageFilter])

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
          <h1 className="text-xl font-bold text-gray-900">จัดสเปคคอม</h1>
          <p className="text-sm text-gray-400">แอดมินเลือกชิ้นส่วนและคิดราคาให้ลูกค้าก่อน แล้วลูกค้าจึงชำระเงิน ส่วนที่ลูกค้าเลือกเองและซื้อผ่านตะกร้าจะอยู่ที่หน้าจัดการคำสั่งซื้อ</p>
        </div>
        <Link
          to="/inventory/custom-build/new"
          className="btn-primary"
        >
          <FiPlus size={16} />
          เพิ่มสเปคใหม่
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="แอดมินต้องทำ" value={`${summary.staff} รายการ`} icon={<FiClipboard />} tone="rose" />
        <SummaryCard label="รอลูกค้าชำระเงิน" value={`${summary.customer} รายการ`} icon={<FiClock />} tone="amber" />
        <SummaryCard label="รอจัดส่ง / กำลังส่ง" value={`${summary.paid} รายการ`} icon={<FiTruck />} tone="rose" />
        <SummaryCard label="จัดส่งสำเร็จ" value={`${summary.delivered} รายการ`} icon={<FiCheckCircle />} tone="emerald" />
      </div>

      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ค้นหาชื่อลูกค้าหรือเลขออเดอร์"
            className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
          />
          <select
            value={stageFilter}
            aria-label="กรองตามขั้นตอน"
            onChange={(event) => setStageFilter(event.target.value as StageGroup | 'all')}
            className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 outline-none focus:border-rose-400"
          >
            {stageOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <CustomBuildTable builds={filteredBuilds} onDelete={handleDelete} />

        <p className="mt-4 text-xs text-gray-400">
          แสดง {filteredBuilds.length} จาก {builds.length} รายการ
        </p>
      </div>
    </main>
  )
}
