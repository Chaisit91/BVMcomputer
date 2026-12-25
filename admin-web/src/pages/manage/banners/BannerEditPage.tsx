import { useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { FiImage, FiMonitor, FiSliders, FiTrash2, FiUpload } from 'react-icons/fi'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Toggle } from '../../../components/ui/Toggle'
import { bannerFormSchema, type BannerFormValues } from '../../../schemas/banner.schema'
import { deleteBannerImage, getBannerDetail, saveBanner, uploadBannerImage } from '../../../services/banner.service'
import type { Banner } from '../../../types/banner'

type LoadStatus = 'loading' | 'error' | 'not_found' | 'success'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100'

const typeOptions = [
  { value: 'hero', label: 'Hero Banner (แบนเนอร์ใหญ่บนสุด)' },
  { value: 'promo', label: 'Banner โปรโมชั่น (แถบการ์ดใต้ Hero)' },
  { value: 'mini_promo_left', label: 'สไลด์กล่องซ้าย — โปรโมชั่นชิ้นส่วนคอม' },
  { value: 'mini_promo_right', label: 'สไลด์กล่องขวา — โปรโมชั่นคอมพร้อมใช้' },
  { value: 'category_hero', label: 'แบนเนอร์หัวหน้าเพจ (หมวดหมู่สินค้า / จัดสเปค / อัปเกรด)' },
]

const MINI_PROMO_TYPES = ['mini_promo_left', 'mini_promo_right']

const CATEGORY_HERO_SLUGS = [
  { value: 'build', label: 'จัดสเปคคอม' },
  { value: 'upgrade-pc', label: 'อัปเกรดคอมเก่า' },
  // Not a hero: posters for the storefront's /guides/check-pc-spec page (several allowed, shown in sortOrder).
  { value: 'spec-guide', label: 'โปสเตอร์คู่มือตรวจสอบสเปคคอม' },
  { value: 'cpu', label: 'ซีพียู' },
  { value: 'gpu', label: 'การ์ดจอ' },
  { value: 'motherboard', label: 'เมนบอร์ด' },
  { value: 'ram', label: 'แรม' },
  { value: 'storage', label: 'ฮาร์ดดิสก์ และ เอสเอสดี' },
  { value: 'psu', label: 'พาวเวอร์ซัพพลาย' },
  { value: 'case', label: 'เคส' },
  { value: 'air-cooler', label: 'ซิงค์ลม' },
  { value: 'liquid-cooler', label: 'ชุดน้ำ' },
  { value: 'cooling', label: 'พัดลม' },
  { value: 'pc-sets', label: 'คอมพิวเตอร์เซตโปรโมชั่น' },
]

export function BannerEditPage() {
  const { bannerId = '' } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [detail, setDetail] = useState<Banner | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BannerFormValues>({
    resolver: zodResolver(bannerFormSchema),
  })

  useEffect(() => {
    let cancelled = false

    getBannerDetail(bannerId)
      .then((result) => {
        if (cancelled) return
        if (!result) {
          setStatus('not_found')
          return
        }
        setDetail(result)
        reset({
          name: result.name,
          type: result.type,
          targetLink: result.targetLink,
          startDate: result.startDate,
          endDate: result.endDate,
          active: result.active,
          tag: result.tag,
          tagColor: result.tagColor,
          subtitle: result.subtitle,
          linkLabel: result.linkLabel,
          sortOrder: result.sortOrder,
          categorySlug: result.categorySlug,
          previewTone: result.previewTone,
        })
        setStatus('success')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [bannerId, reset])

  const name = watch('name')
  const active = watch('active')
  const type = watch('type')
  const tag = watch('tag')
  const previewTone = watch('previewTone')
  const isMiniPromo = MINI_PROMO_TYPES.includes(type)
  const isCategoryHero = type === 'category_hero'

  const onSubmit = handleSubmit(async (values) => {
    try {
      await saveBanner(bannerId, values)
      navigate('/manage/banners')
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setError('root', { message: message ?? 'บันทึกแบนเนอร์ไม่สำเร็จ กรุณาลองใหม่' })
    }
  })

  const handleImageSelected = async (file: File | null) => {
    if (!file) return
    setUploading(true)
    try {
      await uploadBannerImage(bannerId, file)
      setDetail(await getBannerDetail(bannerId))
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleImageDelete = async () => {
    await deleteBannerImage(bannerId)
    setDetail(await getBannerDetail(bannerId))
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
    )
  }

  if (status === 'not_found') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm text-gray-400">
        <p>ไม่พบแบนเนอร์ที่ต้องการ</p>
        <Link to="/manage/banners" className="text-rose-500 hover:underline">
          กลับไปหน้ารายการ
        </Link>
      </div>
    )
  }

  if (status === 'error' || !detail) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-rose-500">
        โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">แก้ไขแบนเนอร์</h1>
        <p className="text-sm text-gray-400">แก้ไขข้อมูลแบนเนอร์โปรโมชั่น</p>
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
                  <input type="text" className={inputClass} {...register('name')} />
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
                {isMiniPromo && (
                  <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3">
                    <p className="mb-3 text-xs font-medium text-rose-500">
                      ช่องสำหรับ{typeOptions.find((option) => option.value === type)?.label} เท่านั้น
                    </p>
                    <div className="space-y-3">
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">คำบรรยายใต้หัวข้อ (Subtitle)</label>
                        <input type="text" placeholder="เช่น เล่นเกมลื่น ทำงานกราฟิกได้เต็มที่" className={inputClass} {...register('subtitle')} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">ข้อความลิงก์ (CTA)</label>
                        <input type="text" placeholder="เช่น ดูการ์ดจอ" className={inputClass} {...register('linkLabel')} />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">ลำดับสไลด์ (เรียงจากน้อยไปมาก)</label>
                        <input type="number" className={inputClass} {...register('sortOrder')} />
                      </div>
                    </div>
                  </div>
                )}
                {isCategoryHero && (
                  <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3">
                    <p className="mb-3 text-xs font-medium text-rose-500">ช่องสำหรับแบนเนอร์หัวหน้าเพจเท่านั้น</p>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-gray-700">
                        หน้าเพจ <span className="text-rose-500">*</span>
                      </label>
                      <select className={inputClass} {...register('categorySlug')}>
                        <option value="">เลือกหน้าเพจ...</option>
                        {CATEGORY_HERO_SLUGS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      {errors.categorySlug && <p className="mt-1 text-xs text-red-500">{errors.categorySlug.message}</p>}
                      <p className="mt-1 text-xs text-gray-400">รูปนี้จะแสดงเป็นพื้นหลังแบนเนอร์บนสุดของหน้านั้นเพจเดียว</p>
                    </div>
                  </div>
                )}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">โทนสีพื้นหลัง (ใช้ตอนยังไม่มีรูปภาพ)</label>
                  <input
                    type="text"
                    placeholder="เช่น from-brand-dark via-ink to-ink-light"
                    className={inputClass}
                    {...register('previewTone')}
                  />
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
                    <label className="mb-1.5 block text-sm font-medium text-gray-700">
                      วันสิ้นสุด <span className="text-rose-500">*</span>
                    </label>
                    <input type="date" className={inputClass} {...register('endDate')} />
                    {errors.endDate && <p className="mt-1 text-xs text-red-500">{errors.endDate.message}</p>}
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
              {detail.imageUrl ? (
                <img
                  src={detail.imageUrl}
                  alt={detail.name}
                  className="h-56 w-full rounded-2xl object-cover"
                />
              ) : (
                <div className={`relative flex h-56 items-center justify-center overflow-hidden rounded-2xl ${detail.previewTone}`}>
                  <span className="rounded-lg bg-black/60 px-4 py-2 text-sm font-semibold text-white">{detail.name}</span>
                </div>
              )}
              <p className="mt-2 text-xs text-gray-500">
                ขนาด: {detail.imageWidth && detail.imageHeight ? `${detail.imageWidth} x ${detail.imageHeight} px` : '-'} | รูปแบบ:{' '}
                {detail.imageFormat || '-'}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => handleImageSelected(event.target.files?.[0] ?? null)}
              />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-default disabled:opacity-60"
                >
                  <FiUpload size={14} />
                  {uploading ? 'กำลังอัปโหลด...' : 'เปลี่ยนรูปภาพ'}
                </button>
                <button
                  type="button"
                  disabled={!detail.imageUrl}
                  onClick={handleImageDelete}
                  className="btn-danger-outline disabled:cursor-default disabled:opacity-60"
                >
                  <FiTrash2 size={14} />
                  ลบรูปภาพ
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
            <FiMonitor className="text-rose-500" />
            ตัวอย่างการแสดงผลบนหน้าแรก (Live Preview)
          </h2>
          <p className="mb-3 text-xs text-gray-400">
            จะแสดงเป็น: {typeOptions.find((option) => option.value === type)?.label}
          </p>
          <div
            className={`relative flex h-40 items-end overflow-hidden rounded-2xl bg-gradient-to-br px-6 py-4 ${previewTone || 'from-gray-700 to-gray-900'}`}
          >
            {detail.imageUrl && <img src={detail.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <div className="relative">
              {tag && (
                <span className="mb-1 inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  {tag}
                </span>
              )}
              <p className="text-lg font-bold text-white">{name || 'ชื่อแบนเนอร์'}</p>
            </div>
          </div>
          {!detail.imageUrl && !previewTone && (
            <p className="mt-2 text-xs text-gray-400">ยังไม่ได้อัปโหลดรูปหรือใส่โทนสีพื้นหลัง — ตัวอย่างนี้ใช้สีเทาเริ่มต้นแทนไปก่อน</p>
          )}
        </div>

        {errors.root && <p className="text-sm text-rose-500">{errors.root.message}</p>}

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
            {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}
          </button>
        </div>
      </form>
    </main>
  )
}
