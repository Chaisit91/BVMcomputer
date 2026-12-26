import { locale } from '../../i18n'
import { useEffect, useState } from 'react'
import { StatCard } from '../../components/dashboard/StatCard'
import { SalesChart } from '../../components/dashboard/SalesChart'
import { StockByCategory } from '../../components/dashboard/StockByCategory'
import { RecentOrdersTable } from '../../components/dashboard/RecentOrdersTable'
import { LowStockList } from '../../components/dashboard/LowStockList'
import { TopProductsTable } from '../../components/dashboard/TopProductsTable'
import { ActionQueueList } from '../../components/dashboard/ActionQueueList'
import { AnnouncementFeed } from '../../components/dashboard/AnnouncementFeed'
import { getDashboardData } from '../../services/dashboard.service'
import { useAppSelector } from '../../store/hooks'
import type { DashboardData } from '../../types/dashboard'
import { DepartmentOverviewPage } from './DepartmentOverviewPage'

type LoadStatus = 'loading' | 'error' | 'success'

export function DashboardPage() {
  const currentUser = useAppSelector((state) => state.auth.user)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [data, setData] = useState<DashboardData | null>(null)

  // The full analytics dashboard pulls from every category/orders/customers
  // endpoint, each individually role-gated on the backend (see
  // roleMiddleware.ts) — a non-super_admin role would fail most of those
  // calls and land on the generic error state below. Give them their
  // department's own overview instead of fetching data they can't see.
  const isSuperAdmin = currentUser?.role === 'super_admin'

  useEffect(() => {
    if (!isSuperAdmin) return
    let cancelled = false

    getDashboardData()
      .then((result) => {
        if (!cancelled) {
          setData(result)
          setStatus('success')
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [isSuperAdmin])

  if (!isSuperAdmin) {
    return <DepartmentOverviewPage />
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
    )
  }

  if (status === 'error' || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-rose-500">
        โหลดข้อมูลแดชบอร์ดไม่สำเร็จ กรุณาลองใหม่
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">สวัสดี, แอดมิน</h1>
          <p className="text-sm text-gray-400">
            ภาพรวมข้อมูลประจำวันที่ {new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {data.stats.map((stat) => (
          <StatCard key={stat.id} {...stat} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="card min-w-0 p-5">
          <h2 className="mb-4 text-sm font-semibold text-gray-800">งานที่ต้องทำตอนนี้</h2>
          <ActionQueueList items={data.actionItems} />
        </section>
        <section className="card min-w-0 p-5 xl:col-span-2">
          <SalesChart daily={data.weeklyTrend} monthly={data.monthlyTrend} />
        </section>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <section className="card p-5">
            <h2 className="mb-4 text-sm font-semibold text-gray-800">คำสั่งซื้อล่าสุด</h2>
            <RecentOrdersTable orders={data.recentOrders} />
          </section>
          <section className="card p-5">
            <h2 className="mb-4 text-sm font-semibold text-gray-800">สต็อกแต่ละหมวด</h2>
            <StockByCategory categories={data.categories} />
          </section>
        </div>
        <div className="min-w-0 space-y-6">
          <section className="card p-5">
            <h2 className="mb-4 text-sm font-semibold text-gray-800">สินค้าใกล้หมด / หมดสต็อก</h2>
            <LowStockList items={data.lowStock} />
          </section>
          <section className="card p-5">
            <h2 className="mb-4 text-sm font-semibold text-gray-800">ประกาศล่าสุด</h2>
            <AnnouncementFeed announcements={data.latestAnnouncements} />
          </section>
        </div>
      </div>

      <section className="card p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-800">สินค้าขายดีเดือนนี้</h2>
        <TopProductsTable products={data.topProducts} />
      </section>
    </main>
  )
}
