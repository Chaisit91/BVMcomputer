import { useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { FiImage, FiMonitor, FiSliders, FiUpload } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { Toggle } from '../../../components/ui/Toggle'
import { bannerFormSchema, type BannerFormValues } from '../../../schemas/banner.schema'
import { createBanner, uploadBannerImage } from '../../../services/banner.service'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100'

const typeOptions = [
  { value: 'hero', label: 'Hero Banner' },
  { value: 'promo', label: 'Banner โปรโมชั่น' },
  { value: 'popup', label: 'Popup โปรโมชั่น' },
]

export function BannerCreatePage() {
  const navigate = useNavigate()
  const [stagedImage, setStagedImage] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BannerFormValues>({
    resolver: zodResolver(bannerFormSchema),
    defaultValues: {
      name: '',
      type: 'hero',
      targetLink: '',
      startDate: '',
      endDate: '',
      active: true,
      tag: '',
      tagColor: '',
      previewTone: '',
    },
  })

  const name = watch('name')
  const active = watch('active')

  const onSubmit = handleSubmit(async (values) => {
    const created = await createBanner(values)
    if (stagedImage) await uploadBannerImage(created.id, stagedImage)
    navigate('/manage/banners')
  })

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">เพิ่มแบนเนอร์ใหม่</h1>
        <p className="text-sm text-gray-400">สร้างแบนเนอร์หรือป็อปอัปแคมเปญใหม่สำหรับแสดงบนหน้าแรกของระบบ</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <div className="card p-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div>
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
                <FiSliders className="text-rose-500" />
                ข้อมูลแบนเนอร์ (Banner Info)
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    ชื่อแบนเนอร์ <span className="text-rose-500">*</span>
                  </label>
                  <input type="text" placeholder="เช่น โปรโมชั่น Summer Sale 2024" className={inputClass} {...register('name')} />
                  {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    ประเภท <span className="text-rose-500">*</span>
                  </label>
                  <select className={inputClass} {...register('type')}>
                    {typeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">ลิงก์ปลายทาง</label>
                  <input type="text" placeholder="เช่น /promotion/summer" className={inputClass} {...register('targetLink')} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">ป้ายข้อความ (Tag)</label>
                    <input type="text" placeholder="เช่น ลดสูงสุด 40%" className={inputClass} {...register('tag')} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">สีป้าย (Tag Color)</label>
                    <select className={inputClass} {...register('tagColor')}>
                      <option value="">ไม่มี</option>
                      <option value="red">แดง</option>
                      <option value="yellow">เหลือง</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">โทนสีพื้นหลัง (ใช้ตอนยังไม่มีรูปภาพ)</label>
                  <input
                    type="text"
                    placeholder="เช่น from-brand-dark via-ink to-ink-light"
                    className={inputClass}
                    {...register('previewTone')}
                  />
                  <p className="mt-1 text-xs text-gray-400">
                    ใช้ไล่สีพื้นหลังแบบ CSS gradient แสดงแทนรูปภาพ ถ้ายังไม่ได้อัปโหลดรูป
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      วันเริ่มต้น <span className="text-rose-500">*</span>
                    </label>
                    <input type="date" className={inputClass} {...register('startDate')} />
                    {errors.startDate && <p className="mt-1 text-xs text-red-500">{errors.startDate.message}</p>}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">วันสิ้นสุด</label>
                    <input type="date" className={inputClass} {...register('endDate')} />
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-sm font-medium text-gray-700">สถานะการแสดงผล</p>
                  <div className="flex items-center gap-3">
                    <Toggle checked={active} onChange={(value) => setValue('active', value)} />
                    <span className="text-sm text-gray-600">{active ? 'กำลังแสดง' : 'ปิดการแสดง'}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:border-l lg:border-gray-100 lg:pl-8">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
                <FiImage className="text-rose-500" />
                รูปภาพแบนเนอร์ (Banner Image)
              </h2>
              {stagedImage ? (
                <img
                  src={URL.createObjectURL(stagedImage)}
                  alt={stagedImage.name}
                  className="h-56 w-full rounded-2xl object-cover"
                />
              ) : (
                <div className="flex h-56 items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 text-xs text-gray-400">
                  ยังไม่ได้เลือกรูปภาพ
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => setStagedImage(event.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-50 py-2 text-sm font-medium text-rose-500 hover:bg-rose-100"
              >
                <FiUpload size={14} />
                {stagedImage ? 'เปลี่ยนรูปภาพ' : 'อัปโหลดรูปภาพ'}
              </button>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
            <FiMonitor className="text-rose-500" />
            ตัวอย่างการแสดงผลบนหน้าแรก (Live Preview)
          </h2>
          <div className="flex h-40 items-center justify-center rounded-2xl bg-rose-500 px-6 text-center">
            <span className="text-xl font-bold uppercase tracking-wide text-white">{name || 'ชื่อแบนเนอร์'}</span>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/manage/banners')}
            className="btn-secondary"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary"
          >
            {isSubmitting ? 'กำลังบันทึก...' : 'เพิ่มแบนเนอร์ใหม่'}
          </button>
        </div>
      </form>
    </main>
  )
}
