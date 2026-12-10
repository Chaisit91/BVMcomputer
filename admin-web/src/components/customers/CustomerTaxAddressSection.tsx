import { useEffect, useState } from 'react'
import { FiEdit2, FiFileText, FiPlus, FiStar, FiTrash2, FiX } from 'react-icons/fi'
import { useConfirm } from '../../hooks/useConfirmDialog'
import {
  createCustomerTaxAddress,
  deleteCustomerTaxAddress,
  listCustomerTaxAddresses,
  setDefaultCustomerTaxAddress,
  updateCustomerTaxAddress,
  type CustomerTaxAddress,
  type CustomerTaxAddressInput,
} from '../../services/customerTaxAddress.service'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100'

const emptyForm: CustomerTaxAddressInput = {
  payerType: 'individual',
  name: '',
  taxId: '',
  phone: '',
  addressLine: '',
  subdistrict: '',
  district: '',
  province: '',
  postalCode: '',
  isDefault: false,
}

export function CustomerTaxAddressSection({ customerId }: { customerId: string }) {
  const [addresses, setAddresses] = useState<CustomerTaxAddress[]>([])
  const [loaded, setLoaded] = useState(false)
  const [editing, setEditing] = useState<CustomerTaxAddress | 'new' | null>(null)
  const [form, setForm] = useState<CustomerTaxAddressInput>(emptyForm)
  const confirm = useConfirm()

  useEffect(() => {
    listCustomerTaxAddresses(customerId).then((result) => {
      setAddresses(result)
      setLoaded(true)
    })
  }, [customerId])

  const openNew = () => {
    setForm(emptyForm)
    setEditing('new')
  }

  const openEdit = (address: CustomerTaxAddress) => {
    const { id, ...rest } = address
    setForm(rest)
    setEditing(address)
  }

  const handleSave = async () => {
    const result =
      editing === 'new'
        ? await createCustomerTaxAddress(customerId, form)
        : await updateCustomerTaxAddress(customerId, (editing as CustomerTaxAddress).id, form)
    setAddresses(result)
    setEditing(null)
  }

  const handleDelete = async (address: CustomerTaxAddress) => {
    if (!(await confirm(`ลบที่อยู่ใบกำกับภาษีของ "${address.name}" นี้?`))) return
    setAddresses(await deleteCustomerTaxAddress(customerId, address.id))
  }

  const handleSetDefault = async (address: CustomerTaxAddress) => {
    setAddresses(await setDefaultCustomerTaxAddress(customerId, address.id))
  }

  return (
    <div className="card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-800">
          <FiFileText className="text-rose-500" />
          ที่อยู่ใบกำกับภาษี (Tax Addresses)
        </h2>
        <button
          type="button"
          onClick={openNew}
          className="flex items-center gap-1 rounded-xl border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
        >
          <FiPlus size={14} /> เพิ่มที่อยู่
        </button>
      </div>

      {loaded && addresses.length === 0 && <p className="py-4 text-center text-sm text-gray-400">ลูกค้ายังไม่มีที่อยู่ใบกำกับภาษีที่บันทึกไว้</p>}

      <div className="space-y-2">
        {addresses.map((address) => (
          <div key={address.id} className="flex items-start gap-3 rounded-xl border border-gray-200 px-4 py-3">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-800">{address.name}</span>
                <span className="text-xs text-gray-400">{address.payerType === 'company' ? 'นิติบุคคล' : 'บุคคลธรรมดา'}</span>
                {address.isDefault && (
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-500">ค่าเริ่มต้น</span>
                )}
              </div>
              <p className="text-sm text-gray-500">เลขผู้เสียภาษี: {address.taxId}</p>
              <p className="mt-1 text-sm text-gray-500">
                {address.addressLine} ต.{address.subdistrict} อ.{address.district} จ.{address.province} {address.postalCode}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {!address.isDefault && (
                <button
                  type="button"
                  onClick={() => handleSetDefault(address)}
                  title="ตั้งเป็นค่าเริ่มต้น"
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-50 hover:text-amber-500"
                >
                  <FiStar size={14} />
                </button>
              )}
              <button type="button" onClick={() => openEdit(address)} className="rounded-lg p-2 text-gray-400 hover:bg-gray-50 hover:text-gray-600">
                <FiEdit2 size={14} />
              </button>
              <button type="button" onClick={() => handleDelete(address)} className="rounded-lg p-2 text-gray-400 hover:bg-gray-50 hover:text-rose-500">
                <FiTrash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEditing(null)}>
          <div onClick={(event) => event.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between">
              <h3 className="text-base font-semibold text-gray-900">{editing === 'new' ? 'เพิ่มที่อยู่ใบกำกับภาษี' : 'แก้ไขที่อยู่ใบกำกับภาษี'}</h3>
              <button type="button" onClick={() => setEditing(null)} aria-label="ปิด" className="text-gray-400 hover:text-gray-600">
                <FiX size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <select
                className={inputClass}
                value={form.payerType}
                onChange={(e) => setForm({ ...form, payerType: e.target.value as 'individual' | 'company' })}
              >
                <option value="individual">บุคคลธรรมดา</option>
                <option value="company">นิติบุคคล</option>
              </select>
              <input
                placeholder="ชื่อ-นามสกุล หรือ ชื่อบริษัท"
                className={inputClass}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <input
                placeholder="เลขประจำตัวผู้เสียภาษี 13 หลัก"
                className={inputClass}
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
              />
              <input
                placeholder="เบอร์โทรศัพท์"
                className={inputClass}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <input
                placeholder="บ้านเลขที่ / หมู่บ้าน / ถนน"
                className={inputClass}
                value={form.addressLine}
                onChange={(e) => setForm({ ...form, addressLine: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="ตำบล/แขวง"
                  className={inputClass}
                  value={form.subdistrict}
                  onChange={(e) => setForm({ ...form, subdistrict: e.target.value })}
                />
                <input
                  placeholder="อำเภอ/เขต"
                  className={inputClass}
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                />
                <input
                  placeholder="จังหวัด"
                  className={inputClass}
                  value={form.province}
                  onChange={(e) => setForm({ ...form, province: e.target.value })}
                />
                <input
                  placeholder="รหัสไปรษณีย์"
                  className={inputClass}
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                />
                ตั้งเป็นที่อยู่เริ่มต้น
              </label>
            </div>
            <button type="button" onClick={handleSave} className="btn-primary mt-5 w-full justify-center">
              บันทึก
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
