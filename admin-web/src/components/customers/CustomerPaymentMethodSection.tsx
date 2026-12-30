import { useEffect, useState } from 'react'
import { FiCreditCard, FiStar, FiTrash2 } from 'react-icons/fi'
import { useConfirm } from '../../hooks/useConfirmDialog'
import {
  deleteCustomerPaymentMethod,
  listCustomerPaymentMethods,
  setDefaultCustomerPaymentMethod,
  type CustomerPaymentMethod,
} from '../../services/customerPaymentMethod.service'
import { typed } from '../../i18n'

const brandLabels: Record<CustomerPaymentMethod['brand'], string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  jcb: 'JCB',
  amex: 'Amex',
  unknown: 'บัตร',
}

// View + delete only, deliberately no add/edit here — card details must come
// from the payment gateway's own token response, never typed in by an admin
// (see Backend-web's customer-payment-method-admin.router.ts).
export function CustomerPaymentMethodSection({ customerId }: { customerId: string }) {
  const [methods, setMethods] = useState<CustomerPaymentMethod[]>([])
  const [loaded, setLoaded] = useState(false)
  const confirm = useConfirm()

  useEffect(() => {
    listCustomerPaymentMethods(customerId).then((result) => {
      setMethods(result)
      setLoaded(true)
    })
  }, [customerId])

  const handleDelete = async (method: CustomerPaymentMethod) => {
    if (!(await confirm(`ลบบัตร ${brandLabels[method.brand]} ...${method.last4} นี้?`))) return
    setMethods(await deleteCustomerPaymentMethod(customerId, method.id))
  }

  const handleSetDefault = async (method: CustomerPaymentMethod) => {
    setMethods(await setDefaultCustomerPaymentMethod(customerId, method.id))
  }

  return (
    <div className="card p-6">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
        <FiCreditCard className="text-rose-500" />
        บัตรที่บันทึกไว้ (Saved Payment Methods)
      </h2>

      {loaded && methods.length === 0 && <p className="py-4 text-center text-sm text-gray-400">ลูกค้ายังไม่มีบัตรที่บันทึกไว้</p>}

      <div className="space-y-2">
        {methods.map((method) => (
          <div key={method.id} className="flex items-center gap-3 rounded-xl border border-gray-200 px-4 py-3">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-800">
                  {brandLabels[method.brand]} •••• {method.last4}
                </span>
                {method.isDefault && (
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-500">ค่าเริ่มต้น</span>
                )}
              </div>
              <p className="text-sm text-gray-500">
                {typed(method.holderName)} · หมดอายุ {String(method.expMonth).padStart(2, '0')}/{method.expYear}
                {method.bankName ? ` · ${typed(method.bankName)}` : ''}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!method.isDefault && (
                <button
                  type="button"
                  onClick={() => handleSetDefault(method)}
                  title="ตั้งเป็นค่าเริ่มต้น"
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-50 hover:text-amber-500"
                >
                  <FiStar size={14} />
                </button>
              )}
              <button type="button" onClick={() => handleDelete(method)} className="rounded-lg p-2 text-gray-400 hover:bg-gray-50 hover:text-rose-500">
                <FiTrash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
