import { FiUser } from 'react-icons/fi'
import { typed } from '../../i18n'

/** What the customer actually sent, shown before staff start picking. */
export function CustomerRequestCard({ customer, notes, hint }: { customer: string; notes: string; hint: string }) {
  return (
    <section className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
        <FiUser size={15} />
        คำขอจากลูกค้า: {typed(customer)}
      </h2>
      <p className="mt-2 whitespace-pre-line text-sm text-gray-700">{typed(notes) || 'ลูกค้าไม่ได้ใส่รายละเอียด'}</p>
      <p className="mt-2 text-sm font-medium text-indigo-700">{hint}</p>
    </section>
  )
}
