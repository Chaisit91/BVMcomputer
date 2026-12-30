import { useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'
import { typed } from '../../i18n'

interface CustomerOption {
  id: string
  fullName: string
  phone: string
  email: string
}

// Module-scoped like ProductPicker's cache — this list rarely changes within
// one admin session.
let cache: CustomerOption[] | null = null

/**
 * Text input that doubles as: search an existing customer (sets customerId,
 * so the build shows up in that customer's own account later), type a fresh
 * name for a guest/walk-in (customerId stays null, name-only like before),
 * or quick-create a brand-new customer row on the spot (name+phone only —
 * no password, so they still can't log in, but the build is linked for real).
 */
export function CustomerPicker({
  customerId,
  customerName,
  onChange,
  className,
  disabled = false,
}: {
  customerId: string | null
  customerName: string
  onChange: (customerId: string | null, name: string) => void
  className?: string
  disabled?: boolean
}) {
  const [query, setQuery] = useState(customerName)
  const [options, setOptions] = useState<CustomerOption[]>(cache ?? [])
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newPhone, setNewPhone] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (cache) return
    api.get<CustomerOption[]>('/customer-lookup').then((res) => {
      cache = res.data
      setOptions(res.data)
    })
  }, [])

  useEffect(() => {
    setQuery(customerName)
  }, [customerName])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
        setCreating(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const q = query.trim().toLowerCase()
  const matches = q
    ? options.filter((c) => c.fullName.toLowerCase().includes(q) || c.phone.includes(q) || c.email.toLowerCase().includes(q)).slice(0, 8)
    : []

  function selectCustomer(customer: CustomerOption) {
    onChange(customer.id, customer.fullName)
    setQuery(customer.fullName)
    setOpen(false)
    setCreating(false)
  }

  function handleTextChange(value: string) {
    setQuery(value)
    // Typing anything un-links whatever was selected — it's a fresh guest
    // name until they pick from the list again.
    onChange(null, value)
    setOpen(true)
  }

  async function handleCreate() {
    if (!query.trim()) return
    const res = await api.post<CustomerOption>('/customer-lookup', { fullName: query.trim(), phone: newPhone })
    cache = [...(cache ?? []), res.data]
    setOptions(cache)
    selectCustomer(res.data)
    setNewPhone('')
  }

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        value={query}
        disabled={disabled}
        onChange={(event) => handleTextChange(event.target.value)}
        onFocus={() => setOpen(true)}
        placeholder="ชื่อลูกค้า (ค้นหาบัญชีที่มีอยู่ หรือพิมพ์ชื่อใหม่สำหรับลูกค้า walk-in)"
        className={className}
      />
      {customerId && (
        <span className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-600">
          ผูกบัญชีแล้ว
        </span>
      )}
      {open && !disabled && (
        <div className="absolute z-10 mt-1 w-full rounded-xl border border-gray-200 bg-white py-1 shadow-lg">
          {q && matches.length === 0 && !creating && (
            <p className="px-3 py-2 text-xs text-gray-400">ไม่พบลูกค้าที่ตรงกับ "{query}" ในระบบ</p>
          )}
          {matches.map((customer) => (
            <button
              key={customer.id}
              type="button"
              onClick={() => selectCustomer(customer)}
              className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
            >
              <span className="font-medium text-gray-800">{typed(customer.fullName)}</span>
              {customer.phone && <span className="ml-2 text-xs text-gray-400">{customer.phone}</span>}
            </button>
          ))}
          {q && !creating && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="block w-full border-t border-gray-100 px-3 py-2 text-left text-sm font-medium text-rose-500 hover:bg-rose-50"
            >
              + เพิ่มลูกค้าใหม่ "{query}"
            </button>
          )}
          {creating && (
            <div className="border-t border-gray-100 p-3">
              <label className="mb-1 block text-xs text-gray-500">เบอร์โทรศัพท์ (ถ้ามี)</label>
              <input
                type="text"
                value={newPhone}
                onChange={(event) => setNewPhone(event.target.value)}
                className="mb-2 w-full rounded-lg border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-rose-400"
              />
              <button
                type="button"
                onClick={handleCreate}
                className="w-full rounded-lg bg-rose-500 py-1.5 text-xs font-medium text-white hover:bg-rose-600"
              >
                สร้างลูกค้าใหม่และเลือก
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
