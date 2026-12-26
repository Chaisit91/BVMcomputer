import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { FiDownload, FiEdit2 } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { Badge } from '../../../components/ui/Badge'
import { StatChip } from '../../../components/ui/SummaryCard'
import { formatDateTime } from '../../../lib/formatDate'
import { getOrderCategories, orderCategories } from '../../../lib/orderCategory'
import { canAccess } from '../../../lib/permissions'
import { getComputerUpgrades } from '../../../services/computerUpgrade.service'
import { getCustomBuilds } from '../../../services/customBuild.service'
import { getOrders, getOrderTotal } from '../../../services/order.service'
import { useAppSelector } from '../../../store/hooks'
import { orderSourceMeta, orderStatusMeta, paymentStatusMeta, type Order, type OrderSource, type OrderStatus, type OrderSummary, type PaymentStatus } from '../../../types/order'

type LoadStatus = 'loading' | 'error' | 'success'

const statusFilterOptions: { value: 'all' | OrderStatus; label: string }[] = [
  { value: 'all', label: 'สถานะคำสั่งซื้อทั้งหมด' },
  ...(Object.keys(orderStatusMeta) as OrderStatus[]).map((value) => ({ value, label: orderStatusMeta[value].label })),
]

const paymentMethodLabels: Record<string, string> = { qr: 'QR พร้อมเพย์', bank: 'โอนธนาคาร', cod: 'เก็บเงินปลายทาง', card: 'บัตร' }

const sourceTabs: { value: 'all' | OrderSource; label: string }[] = [
  { value: 'all', label: 'ทั้งหมด' },
  ...(Object.keys(orderSourceMeta) as OrderSource[]).map((value) => ({ value, label: orderSourceMeta[value].label })),
]

const selectClass = 'rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-rose-400'

export function OrderListPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [orders, setOrders] = useState<Order[]>([])
  const [search, setSearch] = useState('')
  const canOpenRequests = canAccess(useAppSelector((state) => state.auth.user?.role), '/inventory')
  const [waiting, setWaiting] = useState({ builds: 0, upgrades: 0 })

  useEffect(() => {
    if (!canOpenRequests) return
    const open = (row: { orderId: string | null; status: string }) => !row.orderId && row.status !== 'cancelled'
    Promise.all([getCustomBuilds(), getComputerUpgrades()])
      .then(([builds, upgrades]) => setWaiting({ builds: builds.filter(open).length, upgrades: upgrades.filter(open).length }))
      .catch(() => {
        // Only a shortcut: the orders themselves still load.
      })
  }, [canOpenRequests])
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all')
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>('all')
  const [source, setSource] = useState<'all' | OrderSource>('all')
  const [category, setCategory] = useState('all')

  useEffect(() => {
    let cancelled = false

    getOrders()
      .then((result) => {
        if (!cancelled) {
          setOrders(result)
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

  const summary: OrderSummary = useMemo(
    () => ({
      pendingCount: orders.filter((order) => order.orderStatus === 'pending').length,
      preparingCount: orders.filter((order) => order.orderStatus === 'preparing').length,
      shippingCount: orders.filter((order) => order.orderStatus === 'shipping').length,
      completedCount: orders.filter((order) => order.orderStatus === 'completed').length,
      cancelledCount: orders.filter((order) => order.orderStatus === 'cancelled').length,
      unpaidCount: orders.filter((order) => order.paymentStatus === 'pending' && order.orderStatus !== 'cancelled').length,
    }),
    [orders],
  )

  const inSource = useMemo(() => orders.filter((order) => source === 'all' || order.source === source), [orders, source])

  // Counted within the chosen tab. An order with several categories counts under each of them.
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const order of inSource) for (const key of getOrderCategories(order)) counts[key] = (counts[key] ?? 0) + 1
    return counts
  }, [inSource])

  const visibleOrders = useMemo(() => {
    const query = search.trim().toLowerCase()
    return inSource.filter((order) => {
      const matchesSearch = query === '' || [order.orderCode, order.customerName, ...order.items.map((item) => item.name)].some((text) => text.toLowerCase().includes(query))
      return (
        matchesSearch &&
        (category === 'all' || getOrderCategories(order).includes(category)) &&
        (statusFilter === 'all' || order.orderStatus === statusFilter) &&
        (paymentFilter === 'all' || order.paymentStatus === paymentFilter)
      )
    })
  }, [inSource, search, category, statusFilter, paymentFilter])

  const chooseSource = (next: 'all' | OrderSource) => {
    setSource(next)
    setCategory('all') // the chosen category may not exist under the other tab
  }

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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">จัดการคำสั่งซื้อ</h1>
          <p className="text-sm text-gray-400">ตรวจสอบและอัปเดตสถานะคำสั่งซื้อจากลูกค้าได้อย่างสะดวก</p>
        </div>
        <button
          type="button"
          className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
        >
          <FiDownload size={16} />
          ส่งออกรายงาน
        </button>
      </div>

      {waiting.builds + waiting.upgrades > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-amber-900">มีคำขอจากลูกค้าที่ยังไม่ได้สร้างคำสั่งซื้อ</p>
            <p className="text-xs text-amber-800">ลูกค้าจะชำระเงินได้หลังจากสร้างคำสั่งซื้อให้แล้ว</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {waiting.builds > 0 && (
              <Link to="/inventory/custom-build" className="btn-secondary bg-white">
                จัดสเปคคอม ({waiting.builds})
              </Link>
            )}
            {waiting.upgrades > 0 && (
              <Link to="/inventory/computer-upgrade" className="btn-secondary bg-white">
                อัพเกรดคอม ({waiting.upgrades})
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        <StatChip dotColor="bg-amber-500" label="รอชำระเงิน" value={String(summary.unpaidCount)} />
        <StatChip dotColor={orderStatusMeta.pending.dot} label={orderStatusMeta.pending.label} value={String(summary.pendingCount)} />
        <StatChip dotColor={orderStatusMeta.preparing.dot} label={orderStatusMeta.preparing.label} value={String(summary.preparingCount)} />
        <StatChip dotColor={orderStatusMeta.shipping.dot} label={orderStatusMeta.shipping.label} value={String(summary.shippingCount)} />
        <StatChip dotColor={orderStatusMeta.completed.dot} label={orderStatusMeta.completed.label} value={summary.completedCount.toLocaleString()} />
        <StatChip dotColor={orderStatusMeta.cancelled.dot} label={orderStatusMeta.cancelled.label} value={String(summary.cancelledCount)} />
      </div>

      <div className="card p-5">
        <div role="tablist" aria-label="ที่มาของคำสั่งซื้อ" className="flex flex-wrap gap-1 border-b border-gray-100">
          {sourceTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={source === tab.value}
              onClick={() => chooseSource(tab.value)}
              className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium ${source === tab.value ? 'border-rose-500 text-rose-600' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
            >
              {tab.label} ({tab.value === 'all' ? orders.length : orders.filter((order) => order.source === tab.value).length})
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="หมวดหมู่อุปกรณ์">
          <CategoryButton label="ทุกหมวด" count={inSource.length} active={category === 'all'} onClick={() => setCategory('all')} />
          {Object.entries(orderCategories)
            .filter(([key]) => categoryCounts[key])
            .map(([key, { label, icon: Icon }]) => (
              <CategoryButton key={key} label={label} icon={<Icon size={14} />} count={categoryCounts[key]} active={category === key} onClick={() => setCategory(key)} />
            ))}
        </div>

        <div className="my-5 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ค้นหาเลขคำสั่งซื้อ ชื่อลูกค้า หรือชื่อสินค้า"
            className="min-w-[260px] flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
          />
          <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value as 'all' | PaymentStatus)} aria-label="กรองการชำระเงิน" className={selectClass}>
            <option value="all">การชำระเงินทั้งหมด</option>
            {(Object.keys(paymentStatusMeta) as PaymentStatus[]).map((value) => (
              <option key={value} value={value}>
                {paymentStatusMeta[value].label}
              </option>
            ))}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'all' | OrderStatus)} aria-label="กรองสถานะคำสั่งซื้อ" className={selectClass}>
            {statusFilterOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {visibleOrders.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">ไม่พบคำสั่งซื้อที่ค้นหา</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="whitespace-nowrap text-xs text-gray-400">
                  <th className="pb-3 pr-4 font-medium">คำสั่งซื้อ</th>
                  <th className="pb-3 pr-4 font-medium">หมวดหมู่และสินค้า</th>
                  <th className="pb-3 pr-4 font-medium">ลูกค้า</th>
                  <th className="pb-3 pr-4 text-right font-medium">ยอดที่ต้องจ่าย</th>
                  <th className="pb-3 pr-4 font-medium">การชำระเงิน</th>
                  <th className="pb-3 pr-4 font-medium">สถานะ</th>
                  <th className="pb-3 font-medium">
                    <span className="sr-only">การจัดการ</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {visibleOrders.map((order) => (
                  <tr key={order.id} className="align-top hover:bg-gray-50/80">
                    <td className="whitespace-nowrap py-4 pr-4">
                      <Link to={`/manage/orders/${order.id}/edit`} className="font-medium text-rose-500 hover:underline">
                        {order.orderCode}
                      </Link>
                      <p className="mt-0.5 text-xs text-gray-400">{formatDateTime(order.orderedAt)}</p>
                      <span className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${orderSourceMeta[order.source].badgeClass}`}>{orderSourceMeta[order.source].label}</span>
                    </td>
                    <td className="min-w-[300px] py-4 pr-4">
                      <div className="flex flex-wrap gap-1.5">
                        {getOrderCategories(order).map((key) => {
                          const { label, icon: Icon } = orderCategories[key]
                          return (
                            <span
                              key={key}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${key === category ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-600'}`}
                            >
                              <Icon size={12} />
                              {label}
                            </span>
                          )
                        })}
                      </div>
                      <p className="mt-1.5 line-clamp-1 max-w-md text-xs text-gray-500" title={order.items.map((item) => `${item.name} x ${item.quantity}`).join('\n')}>
                        {order.items[0] ? `${order.items[0].name} x ${order.items[0].quantity}` : 'ไม่มีสินค้า'}
                      </p>
                      {order.items.length > 1 && <p className="text-xs text-gray-400">และอีก {order.items.length - 1} รายการ</p>}
                    </td>
                    <td className="py-4 pr-4 text-gray-800">{order.customerName}</td>
                    <td className="whitespace-nowrap py-4 pr-4 text-right font-semibold text-gray-800">฿{getOrderTotal(order).toLocaleString()}</td>
                    <td className="whitespace-nowrap py-4 pr-4">
                      <Badge variant={paymentStatusMeta[order.paymentStatus].variant}>{paymentStatusMeta[order.paymentStatus].label}</Badge>
                      <p className="mt-1 text-xs text-gray-400">{paymentMethodLabels[order.paymentMethod] ?? order.paymentMethod}</p>
                      {order.paymentStatus === 'pending' && order.paymentSlipFilename && <p className="text-xs font-medium text-rose-500">ส่งสลิปแล้ว ต้องตรวจ</p>}
                    </td>
                    <td className="whitespace-nowrap py-4 pr-4">
                      <Badge variant={orderStatusMeta[order.orderStatus].variant}>{orderStatusMeta[order.orderStatus].label}</Badge>
                      {order.trackingNumber && <p className="mt-1 text-xs text-gray-400">{order.trackingNumber}</p>}
                    </td>
                    <td className="py-4">
                      <Link to={`/manage/orders/${order.id}/edit`} className="inline-flex rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600" aria-label="แก้ไข">
                        <FiEdit2 size={16} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-4 text-xs text-gray-400">
          แสดง {visibleOrders.length} จาก {orders.length.toLocaleString()} รายการ
        </p>
      </div>
    </main>
  )
}

function CategoryButton({ label, icon, count, active, onClick }: { label: string; icon?: ReactNode; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${active ? 'border-rose-500 bg-rose-500 text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-rose-300 hover:text-rose-500'}`}
    >
      {icon}
      {label} ({count})
    </button>
  )
}
