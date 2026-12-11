import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { FiFileText, FiMapPin, FiPackage, FiSettings, FiUser } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { customerFormSchema, type CustomerFormValues } from '../../../schemas/customer.schema'
import { createCustomer } from '../../../services/customer.service'
import { createCustomerAddress, type CustomerAddressInput } from '../../../services/customerAddress.service'
import { createCustomerTaxAddress, type CustomerTaxAddressInput } from '../../../services/customerTaxAddress.service'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-default disabled:text-gray-500'

const emptyAddress: Omit<CustomerAddressInput, 'isDefault'> = {
  recipientName: '',
  phone: '',
  addressLine: '',
  subdistrict: '',
  district: '',
  province: '',
  postalCode: '',
}

const emptyTaxAddress: Omit<CustomerTaxAddressInput, 'isDefault'> = {
  payerType: 'individual',
  name: '',
  taxId: '',
  phone: '',
  addressLine: '',
  subdistrict: '',
  district: '',
  province: '',
  postalCode: '',
}

const statusOptions = [
  { value: 'active', label: 'Active (ใช้งานปกติ)' },
  { value: 'inactive', label: 'Inactive (ไม่ได้ใช้งาน)' },
  { value: 'suspended', label: 'Suspended (ถูกระงับ)' },
]

export function UserCreatePage() {
  const navigate = useNavigate()
  const [address, setAddress] = useState(emptyAddress)
  const [taxAddress, setTaxAddress] = useState(emptyTaxAddress)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      fullName: '',
      username: '',
      email: '',
      phone: '',
      status: 'active',
      note: '',
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    const { id } = await createCustomer(values)
    // Covers the walk-in/phone-order admin flow — a customer who can't (or
    // won't) self-register through the storefront still needs a shipping
    // address on file right away, not after a second trip to the edit page.
    if (address.recipientName.trim() && address.addressLine.trim()) {
      await createCustomerAddress(id, { ...address, isDefault: true })
    }
    if (taxAddress.name.trim() && taxAddress.taxId.trim()) {
      await createCustomerTaxAddress(id, { ...taxAddress, isDefault: true })
    }
    navigate('/manage/users')
  })

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">เพิ่มผู้ใช้งานใหม่ (Add New User)</h1>
        <p className="text-sm text-gray-400">กรอกข้อมูลลูกค้าหรือสมาชิกใหม่เพื่อลงทะเบียนบัญชีเข้าสู่ระบบ BVMcomputer</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <div className="card p-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div>
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
                <FiUser className="text-rose-500" />
                ข้อมูลส่วนตัว (Personal Info)
              </h2>
              <div className="mb-5 flex items-center gap-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-gray-200 text-xs text-gray-300">
                  ยังไม่มีรูป
                </span>
                <div>
                  <button
                    type="button"
                    className="rounded-xl border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
                  >
                    อัปโหลดรูปโปรไฟล์
                  </button>
                  <p className="mt-1 text-xs text-gray-400">แนะนำรูปขนาดสี่เหลี่ยมจัตุรัส JPG, PNG ไม่เกิน 2MB</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    ชื่อ-นามสกุล <span className="text-rose-500">*</span>
                  </label>
                  <input type="text" placeholder="เช่น สมชาย รักดี" className={inputClass} {...register('fullName')} />
                  {errors.fullName && <p className="mt-1 text-xs text-red-500">{errors.fullName.message}</p>}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Username <span className="text-rose-500">*</span>
                  </label>
                  <input type="text" placeholder="เช่น somchai_r" className={inputClass} {...register('username')} />
                  {errors.username && <p className="mt-1 text-xs text-red-500">{errors.username.message}</p>}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Email <span className="text-rose-500">*</span>
                  </label>
                  <input type="email" placeholder="เช่น somchai@email.com" className={inputClass} {...register('email')} />
                  {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    เบอร์โทรศัพท์ <span className="text-rose-500">*</span>
                  </label>
                  <input type="text" placeholder="เช่น 081-234-5678" className={inputClass} {...register('phone')} />
                  {errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone.message}</p>}
                </div>
              </div>
            </div>

            <div className="lg:border-l lg:border-gray-100 lg:pl-8">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
                <FiSettings className="text-rose-500" />
                ข้อมูลบัญชี (Account Info)
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">สถานะบัญชี</label>
                  <select className={inputClass} {...register('status')}>
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">วันที่สมัครสมาชิก</label>
                  <input type="text" disabled className={inputClass} value="จะถูกบันทึกอัตโนมัติเมื่อสร้างบัญชี" readOnly />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">เข้าใช้งานล่าสุด</label>
                  <input type="text" disabled className={inputClass} value="ยังไม่มีการเข้าใช้งาน" readOnly />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">หมายเหตุ</label>
                  <textarea
                    rows={3}
                    placeholder="เพิ่มหมายเหตุเพื่อบันทึกประวัติเพิ่มเติมเกี่ยวกับลูกค้ารายนี้..."
                    className={inputClass}
                    {...register('note')}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
            <FiMapPin className="text-rose-500" />
            ที่อยู่สำหรับการจัดส่ง (ถ้ามี)
          </h2>
          <p className="mb-4 text-xs text-gray-400">
            สำหรับกรณีลูกค้าไม่ได้สมัครเองผ่านหน้าร้าน (เช่น สั่งทางโทรศัพท์) — เว้นว่างได้ถ้าจะให้ลูกค้าเพิ่มเองทีหลัง
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ชื่อผู้รับ</label>
              <input
                type="text"
                name="address-recipientName"
                className={inputClass}
                value={address.recipientName}
                onChange={(e) => setAddress({ ...address, recipientName: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">เบอร์โทรผู้รับ</label>
              <input
                type="text"
                name="address-phone"
                className={inputClass}
                value={address.phone}
                onChange={(e) => setAddress({ ...address, phone: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ที่อยู่</label>
              <input
                type="text"
                name="address-addressLine"
                className={inputClass}
                value={address.addressLine}
                onChange={(e) => setAddress({ ...address, addressLine: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ตำบล/แขวง</label>
              <input
                type="text"
                name="address-subdistrict"
                className={inputClass}
                value={address.subdistrict}
                onChange={(e) => setAddress({ ...address, subdistrict: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">อำเภอ/เขต</label>
              <input
                type="text"
                name="address-district"
                className={inputClass}
                value={address.district}
                onChange={(e) => setAddress({ ...address, district: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">จังหวัด</label>
              <input
                type="text"
                name="address-province"
                className={inputClass}
                value={address.province}
                onChange={(e) => setAddress({ ...address, province: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">รหัสไปรษณีย์</label>
              <input
                type="text"
                name="address-postalCode"
                className={inputClass}
                value={address.postalCode}
                onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
            <FiFileText className="text-rose-500" />
            ที่อยู่ใบกำกับภาษี (ถ้ามี)
          </h2>
          <p className="mb-4 text-xs text-gray-400">
            เว้นว่างได้ถ้าลูกค้ายังไม่ต้องการใบกำกับภาษี — บัตรที่บันทึกไว้จะเพิ่มได้หลังบันทึกผู้ใช้นี้แล้วเท่านั้น
            เพราะต้องมาจากระบบชำระเงินโดยตรง
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ประเภทผู้เสียภาษี</label>
              <select
                name="taxAddress-payerType"
                className={inputClass}
                value={taxAddress.payerType}
                onChange={(e) => setTaxAddress({ ...taxAddress, payerType: e.target.value as 'individual' | 'company' })}
              >
                <option value="individual">บุคคลธรรมดา</option>
                <option value="company">นิติบุคคล</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ชื่อ-นามสกุล / ชื่อบริษัท</label>
              <input
                type="text"
                name="taxAddress-name"
                className={inputClass}
                value={taxAddress.name}
                onChange={(e) => setTaxAddress({ ...taxAddress, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">เลขประจำตัวผู้เสียภาษี</label>
              <input
                type="text"
                name="taxAddress-taxId"
                className={inputClass}
                value={taxAddress.taxId}
                onChange={(e) => setTaxAddress({ ...taxAddress, taxId: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">เบอร์โทรศัพท์</label>
              <input
                type="text"
                name="taxAddress-phone"
                className={inputClass}
                value={taxAddress.phone}
                onChange={(e) => setTaxAddress({ ...taxAddress, phone: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ที่อยู่</label>
              <input
                type="text"
                name="taxAddress-addressLine"
                className={inputClass}
                value={taxAddress.addressLine}
                onChange={(e) => setTaxAddress({ ...taxAddress, addressLine: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">ตำบล/แขวง</label>
              <input
                type="text"
                name="taxAddress-subdistrict"
                className={inputClass}
                value={taxAddress.subdistrict}
                onChange={(e) => setTaxAddress({ ...taxAddress, subdistrict: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">อำเภอ/เขต</label>
              <input
                type="text"
                name="taxAddress-district"
                className={inputClass}
                value={taxAddress.district}
                onChange={(e) => setTaxAddress({ ...taxAddress, district: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">จังหวัด</label>
              <input
                type="text"
                name="taxAddress-province"
                className={inputClass}
                value={taxAddress.province}
                onChange={(e) => setTaxAddress({ ...taxAddress, province: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">รหัสไปรษณีย์</label>
              <input
                type="text"
                name="taxAddress-postalCode"
                className={inputClass}
                value={taxAddress.postalCode}
                onChange={(e) => setTaxAddress({ ...taxAddress, postalCode: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
            <FiPackage className="text-rose-500" />
            ประวัติการสั่งซื้อล่าสุด (Recent Orders)
          </h2>
          <p className="py-8 text-center text-sm text-gray-400">ยังไม่มีประวัติการสั่งซื้อสำหรับผู้ใช้ใหม่</p>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/manage/users')}
            className="btn-secondary"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary"
          >
            {isSubmitting ? 'กำลังบันทึก...' : 'เพิ่มผู้ใช้งานใหม่'}
          </button>
        </div>
      </form>
    </main>
  )
}
