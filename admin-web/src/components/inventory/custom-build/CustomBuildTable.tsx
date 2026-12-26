import { FiEdit2, FiEye, FiTrash2 } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { RequestSourceBadge, RequestStageCell } from '../RequestCells'
import { formatDateTime } from '../../../lib/formatDate'
import { buildStage, type CustomBuild } from '../../../types/customBuild'

const columns = [
  'ลำดับ',
  'รูป AI',
  'เลขออเดอร์',
  'ชื่อลูกค้า',
  'ที่มา',
  'ตอนนี้อยู่ขั้นไหน',
  'วันที่บันทึก',
  'ซีพียู',
  'การ์ดจอ',
  'เมนบอร์ด',
  'แรม',
  'ฮาร์ดดิสก์/เอสเอสดี',
  'พาวเวอร์ซัพพลาย',
  'เคส',
  'ชุดระบายความร้อน',
  'ราคารวม',
  'การจัดการ',
]

export function CustomBuildTable({ builds, onDelete }: { builds: CustomBuild[]; onDelete: (build: CustomBuild) => void }) {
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
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {builds.map((build, index) => (
            <tr key={build.id} className="whitespace-nowrap">
              <td className="py-3 pr-4 text-gray-500">{index + 1}</td>
              <td className="py-3 pr-4">
                {build.aiPreviewImageUrl ? (
                  <img src={build.aiPreviewImageUrl} alt={`รูปตัวอย่าง AI ของ ${build.customer}`} className="h-10 w-10 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-50 text-[10px] text-gray-300">
                    ไม่มี
                  </div>
                )}
              </td>
              <td className="py-3 pr-4 font-medium text-gray-800">{build.orderNo}</td>
              <td className="py-3 pr-4 text-gray-600">{build.customer}</td>
              <td className="py-3 pr-4">
                <RequestSourceBadge fromCustomer={build.requestedByCustomer} />
              </td>
              <td className="py-3 pr-4">
                <RequestStageCell stage={buildStage(build)} order={build.order} editPath={`/inventory/custom-build/${build.id}/edit`} />
              </td>
              <td className="py-3 pr-4 text-gray-400">{formatDateTime(build.createdAt)}</td>
              <td className="py-3 pr-4 text-gray-600">{build.components.cpu}</td>
              <td className="py-3 pr-4 text-gray-600">{build.components.gpu}</td>
              <td className="py-3 pr-4 text-gray-600">{build.components.motherboard}</td>
              <td className="py-3 pr-4 text-gray-600">{build.components.ram}</td>
              <td className="py-3 pr-4 text-gray-600">{build.components.storage}</td>
              <td className="py-3 pr-4 text-gray-600">{build.components.psu}</td>
              <td className="py-3 pr-4 text-gray-600">{build.components.case}</td>
              <td className="py-3 pr-4 text-gray-600">{build.components.cooling}</td>
              <td className="py-3 pr-4 font-medium text-gray-800">฿{build.total.toLocaleString()}</td>
              <td className="py-3 pr-4">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/inventory/custom-build/${build.id}`}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    aria-label="ดูรายละเอียด"
                  >
                    <FiEye size={16} />
                  </Link>
                  <Link
                    to={`/inventory/custom-build/${build.id}/edit`}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                    aria-label="แก้ไข"
                  >
                    <FiEdit2 size={16} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => onDelete(build)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-500"
                    aria-label={`ลบรายการของ ${build.customer}`}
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
  )
}
