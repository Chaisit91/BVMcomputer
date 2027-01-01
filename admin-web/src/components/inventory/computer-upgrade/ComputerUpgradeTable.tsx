import { FiArrowRight, FiEdit2, FiEye, FiTrash2 } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { RequestSourceBadge, RequestStageCell } from '../RequestCells'
import { formatDateTime } from '../../../lib/formatDate'
import { COMPONENT_SLOT_LABELS } from '../../../types/componentSlots'
import { upgradeStage, type ComputerUpgrade } from '../../../types/computerUpgrade'
import { typed } from '../../../i18n'

const columns = ['ลำดับ', 'ชื่อลูกค้า', 'ที่มา', 'ตอนนี้อยู่ขั้นไหน', 'วันที่บันทึก', 'ของเดิม → ของใหม่', 'ตรวจสอบแล้ว', 'การจัดการ']

export function ComputerUpgradeTable({ upgrades, onDelete }: { upgrades: ComputerUpgrade[]; onDelete: (upgrade: ComputerUpgrade) => void }) {
  if (upgrades.length === 0) {
    return <p className="py-8 text-center text-sm text-gray-400">ไม่พบรายการที่ค้นหา</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="whitespace-nowrap text-xs text-gray-400">
            {columns.map((col) => (
              <th key={col} className="pb-3 pr-4 font-medium">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {upgrades.map((upgrade, index) => {
            const verifiedCount = upgrade.items.filter((item) => item.verifiedByAdmin).length
            return (
              <tr key={upgrade.id} className="whitespace-nowrap">
                <td className="py-3 pr-4 text-gray-500">{index + 1}</td>
                <td className="py-3 pr-4 font-medium text-gray-800">{typed(upgrade.customerName)}</td>
                <td className="py-3 pr-4">
                  <RequestSourceBadge fromCustomer={upgrade.requestedByCustomer} />
                </td>
                <td className="py-3 pr-4">
                  <RequestStageCell stage={upgradeStage(upgrade)} order={upgrade.order} editPath={`/inventory/computer-upgrade/${upgrade.id}/edit`} />
                </td>
                <td className="py-3 pr-4 text-gray-400">{formatDateTime(upgrade.createdAt)}</td>
                <td className="whitespace-normal py-3 pr-4">
                  {upgrade.items.length === 0 ? (
                    <span className="text-xs text-gray-400">ยังไม่มีรายการ</span>
                  ) : (
                    <ul className="min-w-[260px] space-y-1">
                      {upgrade.items.map((item) => (
                        <li key={item.id} className="flex items-center gap-1.5 text-xs">
                          <span className="w-16 shrink-0 font-medium text-gray-500">
                            {COMPONENT_SLOT_LABELS[item.slot]}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-gray-600">
                            {typed(item.oldItemDescription) || 'ไม่ทราบของเดิม'}
                          </span>
                          <FiArrowRight className="shrink-0 text-gray-300" size={11} />
                          <span className="min-w-0 flex-1 truncate font-medium text-gray-800">
                            {typed(item.newProductName) ?? 'ยังไม่เลือก'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="py-3 pr-4 text-gray-600">
                  {verifiedCount} / {upgrade.items.length}
                </td>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/inventory/computer-upgrade/${upgrade.id}`}
                      className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                      aria-label="ดูรายละเอียด"
                    >
                      <FiEye size={16} />
                    </Link>
                    <Link
                      to={`/inventory/computer-upgrade/${upgrade.id}/edit`}
                      className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                      aria-label="แก้ไข"
                    >
                      <FiEdit2 size={16} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => onDelete(upgrade)}
                      className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-500"
                      aria-label={`ลบรายการของ ${typed(upgrade.customerName)}`}
                    >
                      <FiTrash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
