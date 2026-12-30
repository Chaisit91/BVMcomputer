import { Fragment, useState } from 'react'
import { FiChevronDown, FiEdit2, FiEye, FiTrash2 } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { RequestSourceBadge, RequestStageCell } from '../RequestCells'
import { formatDateTime } from '../../../lib/formatDate'
import { COMPONENT_SLOTS, type ComponentSlot } from '../../../types/componentSlots'
import { buildStage, type CustomBuild } from '../../../types/customBuild'
import { typed } from '../../../i18n'

const slotLabels: Record<ComponentSlot, string> = {
  cpu: 'ซีพียู',
  gpu: 'การ์ดจอ',
  motherboard: 'เมนบอร์ด',
  ram: 'แรม',
  storage: 'ฮาร์ดดิสก์/เอสเอสดี',
  psu: 'พาวเวอร์ซัพพลาย',
  case: 'เคส',
  cooling: 'ชุดระบายความร้อน',
}

// The two parts that tell one build from another at a glance; the rest are one click away.
const mainSlots: ComponentSlot[] = ['cpu', 'gpu']

const columns = ['ออเดอร์ / ลูกค้า', 'ตอนนี้อยู่ขั้นไหน', 'ชิ้นส่วน']
const iconButton = 'rounded-lg p-1.5 text-gray-400'

export function CustomBuildTable({ builds, onDelete }: { builds: CustomBuild[]; onDelete: (build: CustomBuild) => void }) {
  const [openId, setOpenId] = useState<string | null>(null)

  if (builds.length === 0) {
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
            <th className="pb-3 pr-4 text-right font-medium">ราคารวม</th>
            <th className="pb-3 font-medium">
              <span className="sr-only">การจัดการ</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {builds.map((build) => {
            const missing = COMPONENT_SLOTS.filter((slot) => !build.componentIds[slot])
            const picked = COMPONENT_SLOTS.length - missing.length
            const open = openId === build.id
            return (
              <Fragment key={build.id}>
                <tr className="align-top hover:bg-gray-50/80">
                  <td className="py-4 pr-4">
                    <div className="flex items-start gap-3">
                      {build.aiPreviewImageUrl && (
                        <img src={build.aiPreviewImageUrl} alt={`รูปตัวอย่าง AI ของ ${typed(build.customer)}`} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                      )}
                      <div>
                        <p className="whitespace-nowrap font-medium text-gray-900">{build.orderNo}</p>
                        <p className="mt-0.5 text-gray-700">{typed(build.customer)}</p>
                        <p className="mb-2 mt-0.5 whitespace-nowrap text-xs text-gray-400">{formatDateTime(build.createdAt)}</p>
                        <RequestSourceBadge fromCustomer={build.requestedByCustomer} />
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap py-4 pr-4">
                    <RequestStageCell stage={buildStage(build)} order={build.order} editPath={`/inventory/custom-build/${build.id}/edit`} />
                  </td>
                  <td className="min-w-[300px] py-4 pr-4">
                    {picked > 0 && (
                      <dl className="space-y-1">
                        {mainSlots.map((slot) => (
                          <div key={slot} className="flex gap-2 text-xs">
                            <dt className="w-12 shrink-0 text-gray-400">{slotLabels[slot]}</dt>
                            <dd className="line-clamp-1 text-gray-700" title={build.components[slot]}>
                              {build.componentIds[slot] ? build.components[slot] : <span className="text-gray-300">ยังไม่ได้เลือก</span>}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? null : build.id)}
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:underline"
                    >
                      {open ? 'ซ่อนชิ้นส่วน' : `ดูชิ้นส่วนทั้งหมด (เลือกแล้ว ${picked}/${COMPONENT_SLOTS.length})`}
                      <FiChevronDown size={14} className={open ? 'rotate-180' : ''} />
                    </button>
                    {picked > 0 && missing.length > 0 && (
                      <p className="mt-1 text-xs text-amber-600">ยังไม่ได้เลือก: {missing.map((slot) => slotLabels[slot]).join(', ')}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap py-4 pr-4 text-right font-semibold text-gray-900">฿{build.total.toLocaleString()}</td>
                  <td className="py-4">
                    <div className="flex items-center justify-end gap-1">
                      <Link to={`/inventory/custom-build/${build.id}`} className={`${iconButton} hover:bg-gray-100 hover:text-gray-600`} aria-label="ดูรายละเอียด">
                        <FiEye size={16} />
                      </Link>
                      <Link to={`/inventory/custom-build/${build.id}/edit`} className={`${iconButton} hover:bg-gray-100 hover:text-gray-600`} aria-label="แก้ไข">
                        <FiEdit2 size={16} />
                      </Link>
                      <button type="button" onClick={() => onDelete(build)} className={`${iconButton} hover:bg-rose-50 hover:text-rose-500`} aria-label={`ลบรายการของ ${typed(build.customer)}`}>
                        <FiTrash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
                {open && (
                  <tr>
                    <td colSpan={5} className="pb-5">
                      <dl aria-label={`ชิ้นส่วนของ ${build.orderNo}`} className="grid gap-x-8 rounded-xl bg-gray-50 px-5 py-2 lg:grid-cols-2">
                        {COMPONENT_SLOTS.map((slot) => (
                          <div key={slot} className="flex items-baseline gap-3 border-b border-gray-100 py-2.5 text-sm">
                            <dt className="w-36 shrink-0 text-xs text-gray-500">{slotLabels[slot]}</dt>
                            {build.componentIds[slot] ? (
                              <dd className="flex min-w-0 flex-1 justify-between gap-3">
                                <span className="text-gray-800">{build.components[slot]}</span>
                                <span className="shrink-0 font-medium text-gray-700">฿{build.prices[slot].toLocaleString()}</span>
                              </dd>
                            ) : (
                              <dd className="text-gray-400">ยังไม่ได้เลือก</dd>
                            )}
                          </div>
                        ))}
                      </dl>
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
