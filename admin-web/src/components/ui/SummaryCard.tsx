import type { ReactNode } from 'react'

type SummaryTone = 'rose' | 'amber' | 'emerald' | 'gray' | 'blue' | 'purple'

const toneStyles: Record<SummaryTone, string> = {
  rose: 'text-rose-500',
  amber: 'text-amber-500',
  emerald: 'text-emerald-500',
  gray: 'text-gray-500',
  blue: 'text-blue-500',
  purple: 'text-purple-500',
}

interface SummaryCardProps {
  label: string
  value: string
  icon: ReactNode
  tone: SummaryTone
}

export function SummaryCard({ label, value, icon, tone }: SummaryCardProps) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <span className={`flex shrink-0 items-center justify-center text-xl ${toneStyles[tone]}`}>
          {icon}
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tabular-nums text-gray-900">{value}</p>
    </div>
  )
}

interface StatChipProps {
  label: string
  value: string
  dotColor: string
}

export function StatChip({ label, value, dotColor }: StatChipProps) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${dotColor}`} />
        <p className="text-xs font-medium text-gray-500">{label}</p>
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-gray-900">{value}</p>
    </div>
  )
}
