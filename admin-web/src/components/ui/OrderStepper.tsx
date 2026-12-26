import { FiMinus, FiPlus } from 'react-icons/fi'

interface OrderStepperProps {
  value: number
  onChange: (value: number) => void
}

/** Slide order as − / number / + so nobody has to type a bare number: 1 shows first. */
export function OrderStepper({ value, onChange }: OrderStepperProps) {
  const set = (next: number) => onChange(Math.max(0, Math.min(99, Math.round(next) || 0)))
  const buttonClass = 'flex h-10 w-10 items-center justify-center text-gray-500 hover:bg-rose-50 hover:text-rose-500 disabled:opacity-40'
  return (
    <div className="inline-flex items-center overflow-hidden rounded-xl border border-gray-200 bg-white">
      <button type="button" onClick={() => set(value - 1)} disabled={value <= 0} aria-label="ลดลำดับ" className={buttonClass}>
        <FiMinus size={15} />
      </button>
      <input
        type="number"
        min={0}
        max={99}
        value={value}
        aria-label="ลำดับสไลด์"
        onChange={(event) => set(Number(event.target.value))}
        className="h-10 w-14 border-x border-gray-200 text-center text-sm font-semibold text-gray-800 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" onClick={() => set(value + 1)} aria-label="เพิ่มลำดับ" className={buttonClass}>
        <FiPlus size={15} />
      </button>
    </div>
  )
}
