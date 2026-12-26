import { Link } from 'react-router-dom'
import type { StatCardData } from '../../types/dashboard'

export function StatCard({ label, value, note, href, alert }: StatCardData) {
  return (
    <Link to={href} className="card block p-4 sm:p-5 hover:border-ink">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`mt-1.5 text-xl font-semibold sm:text-2xl tabular-nums ${alert ? 'text-rose-600' : 'text-gray-900'}`}>{value}</p>
      <p className="mt-1 text-xs text-gray-500">{note}</p>
    </Link>
  )
}
