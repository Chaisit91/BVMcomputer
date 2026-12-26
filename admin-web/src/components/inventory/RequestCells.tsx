import { Link } from 'react-router-dom'
import { canAccess } from '../../lib/permissions'
import { requestStageMeta, type RequestOrder, type RequestStage } from '../../lib/requestStage'
import { useAppSelector } from '../../store/hooks'

/** Who started this row: the customer from the storefront, or staff by hand. */
export function RequestSourceBadge({ fromCustomer }: { fromCustomer: boolean }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${fromCustomer ? 'bg-indigo-50 text-indigo-600' : 'bg-gray-100 text-gray-600'}`}>
      {fromCustomer ? 'ลูกค้าส่งคำขอมา' : 'แอดมินเพิ่มเอง'}
    </span>
  )
}

/** Where the request is now, plus a link when staff have something to do or look at. */
export function RequestStageCell({ stage, order, editPath }: { stage: RequestStage; order: RequestOrder | null; editPath: string }) {
  const role = useAppSelector((state) => state.auth.user?.role)
  const meta = requestStageMeta[stage]
  const action = order
    ? canAccess(role, '/manage/orders')
      ? { to: `/manage/orders/${order.id}/edit`, label: stage === 'check_slip' ? 'ตรวจสลิป' : 'ดูคำสั่งซื้อ' }
      : null
    : stage === 'cancelled'
      ? null
      : { to: editPath, label: stage === 'pick' ? 'จัดให้ลูกค้า' : 'สร้างคำสั่งซื้อ' }
  return (
    <div className="flex items-center gap-2">
      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${meta.badgeClass}`}>{meta.label}</span>
      {action && (
        <Link to={action.to} className="text-xs font-semibold text-rose-500 hover:underline">
          {action.label}
        </Link>
      )}
    </div>
  )
}
