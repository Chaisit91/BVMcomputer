import { useEffect, useMemo, useState } from 'react'
import { useConfirm } from '../../../hooks/useConfirmDialog'
import { useScheduleDelete } from '../../../hooks/usePendingDelete'
import { FiEdit2, FiGrid, FiImage, FiLayers, FiMonitor, FiPlus, FiTrash2 } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { Badge } from '../../../components/ui/Badge'
import { StatChip } from '../../../components/ui/SummaryCard'
import { Toggle } from '../../../components/ui/Toggle'
import { deriveBannerStatus } from '../../../lib/bannerStatus'
import { formatDateTime } from '../../../lib/formatDate'
import { deleteBanner, getBanners, updateBannerActive } from '../../../services/banner.service'
import type { Banner, BannerStatus, BannerSummary, BannerType } from '../../../types/banner'
import { typed } from '../../../i18n'

type LoadStatus = 'loading' | 'error' | 'success'

/** Matches admin-web's CATEGORY_HERO_SLUGS in the create/edit forms — used to show a readable
 * page name next to the type label instead of a bare slug. */
const categoryHeroLabels: Record<string, string> = {
  build: 'จัดสเปคคอม',
  'upgrade-pc': 'อัปเกรดคอมเก่า',
  'spec-guide': 'โปสเตอร์คู่มือตรวจสอบสเปคคอม',
  cpu: 'ซีพียู',
  gpu: 'การ์ดจอ',
  motherboard: 'เมนบอร์ด',
  ram: 'แรม',
  storage: 'ฮาร์ดดิสก์ และ เอสเอสดี',
  psu: 'พาวเวอร์ซัพพลาย',
  case: 'เคส',
  'air-cooler': 'ซิงค์ลม',
  'liquid-cooler': 'ชุดน้ำ',
  cooling: 'พัดลม',
  'desktop-pc': 'คอมพิวเตอร์ตั้งโต๊ะ',
  'pc-sets': 'คอมพิวเตอร์เซตโปรโมชั่น',
}

const typeLabels: Record<BannerType, string> = {
  hero: 'Hero Banner',
  promo: 'Banner โปรโมชั่น',
  popup: 'Popup โปรโมชั่น',
  mini_promo_left: 'สไลด์กล่องซ้าย — ชิ้นส่วนคอม',
  mini_promo_right: 'สไลด์กล่องขวา — คอมพร้อมใช้',
  category_hero: 'แบนเนอร์หัวหน้าเพจ',
  image_banner_left: 'กล่องภาพซ้าย',
  image_banner_right: 'กล่องภาพขวา',
  wide_banner: 'แบนเนอร์เต็มความกว้าง',
}

/**
 * Every section of frontendweb that has its own admin-manageable banner, grouped here so an
 * admin always knows exactly where on the site a banner will show before they add, edit, or
 * delete one — instead of one flat list mixing 6 unrelated banner types together.
 */
interface BannerGroup {
  key: string
  title: string
  icon: typeof FiImage
  /** Plain-language answer to "where does this show on frontendweb?" */
  location: string
  types: BannerType[]
  /** Type pre-selected when clicking this group's own "+ เพิ่ม" button. */
  newType: BannerType
  /** Shown per-row only for groups spanning more than one BannerType (so rows stay distinguishable). */
  showTypeColumn: boolean
}

const bannerGroups: BannerGroup[] = [
  {
    key: 'hero',
    title: 'Hero Banner',
    icon: FiMonitor,
    location: 'แสดงบนสุดของหน้าแรก — สไลด์ภาพใหญ่เต็มความกว้างพร้อมจุดเลื่อนด้านล่าง',
    types: ['hero'],
    newType: 'hero',
    showTypeColumn: false,
  },
  {
    key: 'promo',
    title: 'Banner โปรโมชั่น',
    icon: FiLayers,
    location: 'แสดงเป็นแถบการ์ดเลื่อน (เลื่อนดูได้ทีละ 3 การ์ด) อยู่ใต้ Hero Banner บนหน้าแรก',
    types: ['promo'],
    newType: 'promo',
    showTypeColumn: false,
  },
  {
    key: 'mini_promo',
    title: 'สไลด์โปรโมชั่นคู่ซ้าย-ขวา',
    icon: FiGrid,
    location: 'แสดงเป็นกล่องโปรโมชั่น 2 กล่องวางคู่กันกลางหน้าแรก (กล่องซ้าย = ชิ้นส่วนคอม, กล่องขวา = คอมพร้อมใช้)',
    types: ['mini_promo_left', 'mini_promo_right'],
    newType: 'mini_promo_left',
    showTypeColumn: true,
  },
  {
    key: 'category_hero',
    title: 'แบนเนอร์หัวหน้าเพจ',
    icon: FiImage,
    location: 'แสดงบนสุดของหน้าหมวดหมู่สินค้าแต่ละหน้า เช่น ซีพียู การ์ดจอ จัดสเปคคอม อัปเกรดคอมเก่า ฯลฯ (เลือกหน้าเพจตอนสร้าง)',
    types: ['category_hero'],
    newType: 'category_hero',
    showTypeColumn: true,
  },
  {
    key: 'image_banner',
    title: 'กล่องภาพซ้าย-ขวา',
    icon: FiGrid,
    location: 'แสดงเป็นภาพ 2 กล่องวางคู่กันบนหน้าแรก ระหว่าง "คอมเซ็ตแนะนำ" กับ "สินค้ามาใหม่"',
    types: ['image_banner_left', 'image_banner_right'],
    newType: 'image_banner_left',
    showTypeColumn: true,
  },
  {
    key: 'wide_banner',
    title: 'แบนเนอร์เต็มความกว้าง',
    icon: FiMonitor,
    location: 'แสดงเต็มความกว้างบนหน้าแรก ระหว่าง "สินค้าขายดี" กับ "บทความและรีวิว"',
    types: ['wide_banner'],
    newType: 'wide_banner',
    showTypeColumn: false,
  },
  // "popup" (Popup โปรโมชั่น) intentionally left out — not wired to frontendweb yet; re-add
  // here once that feature actually exists.
]

const statusFilterOptions: { value: 'all' | BannerStatus; label: string }[] = [
  { value: 'all', label: 'สถานะทั้งหมด' },
  { value: 'active', label: 'กำลังแสดง' },
  { value: 'inactive', label: 'หยุดแสดง' },
  { value: 'expired', label: 'หมดอายุ' },
]

export function BannerListPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [banners, setBanners] = useState<Banner[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | BannerStatus>('all')

  useEffect(() => {
    let cancelled = false

    getBanners()
      .then((result) => {
        if (!cancelled) {
          setBanners(result)
          setStatus('success')
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [])

  const summary: BannerSummary = useMemo(
    () => ({
      totalCount: banners.length,
      activeCount: banners.filter((b) => b.status === 'active').length,
      inactiveCount: banners.filter((b) => b.status === 'inactive').length,
      expiredCount: banners.filter((b) => b.status === 'expired').length,
    }),
    [banners],
  )

  const toggleActive = async (banner: Banner) => {
    if (banner.status === 'expired') return
    const nextActive = !banner.active
    await updateBannerActive(banner.id, nextActive)
    setBanners((prev) =>
      prev.map((item) =>
        item.id === banner.id ? { ...item, active: nextActive, status: deriveBannerStatus(nextActive, item.endDate) } : item,
      ),
    )
  }

  const confirm = useConfirm()
  const scheduleDelete = useScheduleDelete()

  const handleDelete = async (banner: Banner) => {
    const typeDetail =
      banner.type === 'category_hero'
        ? `${typeLabels[banner.type]} — ${categoryHeroLabels[banner.categorySlug] ?? banner.categorySlug}`
        : typeLabels[banner.type]
    if (!(await confirm(`ยืนยันการลบแบนเนอร์ "${typed(banner.name)}" — ${typeDetail}?`))) return
    setBanners((prev) => prev.filter((item) => item.id !== banner.id))
    scheduleDelete(`ลบแบนเนอร์ "${typed(banner.name)}" สำเร็จ`, () => deleteBanner(banner.id), () => {
      setBanners((prev) => [...prev, banner])
    })
  }

  const filteredBanners = useMemo(() => {
    const query = search.trim().toLowerCase()
    return banners.filter((banner) => {
      const matchesSearch =
        query === '' || banner.name.toLowerCase().includes(query) || banner.targetLink.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'all' || banner.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [banners, search, statusFilter])

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-rose-500">
        โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">จัดการโฆษณาและแบนเนอร์</h1>
        <p className="text-sm text-gray-400">
          แบ่งตามตำแหน่งที่แสดงผลจริงบนหน้าเว็บ — กด "+ เพิ่ม" ในหมวดที่ต้องการ ระบบจะเลือกประเภทให้อัตโนมัติ
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatChip dotColor="bg-gray-400" label="แบนเนอร์ทั้งหมด" value={String(summary.totalCount)} />
        <StatChip dotColor="bg-emerald-500" label="กำลังแสดง" value={String(summary.activeCount)} />
        <StatChip dotColor="bg-gray-400" label="หยุดแสดง" value={String(summary.inactiveCount)} />
        <StatChip dotColor="bg-rose-500" label="หมดอายุ" value={String(summary.expiredCount)} />
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="ค้นหาชื่อแบนเนอร์ หรือ ลิงก์ปลายทาง (ค้นหาทุกหมวดพร้อมกัน)..."
          className="min-w-[260px] flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
        />
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as 'all' | BannerStatus)}
          className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-rose-400"
        >
          {statusFilterOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {bannerGroups.map((group) => {
        const groupBanners = filteredBanners.filter((banner) => group.types.includes(banner.type))
        const Icon = group.icon
        return (
          <section key={group.key} className="card p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                  <Icon size={18} />
                </span>
                <div>
                  <h2 className="text-base font-bold text-gray-900">{group.title}</h2>
                  <p className="text-xs text-gray-400">{group.location}</p>
                </div>
              </div>
              <Link to={`/manage/banners/new?type=${group.newType}`} className="btn-primary shrink-0">
                <FiPlus size={16} />
                เพิ่ม{group.title}
              </Link>
            </div>

            {groupBanners.length === 0 ? (
              <p className="rounded-xl border border-dashed border-gray-200 py-8 text-center text-sm text-gray-400">
                ยังไม่มีแบนเนอร์ในหมวดนี้
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="whitespace-nowrap text-xs text-gray-400">
                      <th className="pb-3 pr-4 font-medium">ภาพตัวอย่าง</th>
                      <th className="pb-3 pr-4 font-medium">ชื่อแบนเนอร์</th>
                      {group.showTypeColumn && <th className="pb-3 pr-4 font-medium">รายละเอียด</th>}
                      <th className="pb-3 pr-4 font-medium">ลิงก์ปลายทาง</th>
                      <th className="pb-3 pr-4 font-medium">วันเริ่มต้น</th>
                      <th className="pb-3 pr-4 font-medium">วันสิ้นสุด</th>
                      <th className="pb-3 pr-4 font-medium">สถานะ</th>
                      <th className="pb-3 pr-4 font-medium">การจัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {groupBanners.map((banner) => (
                      <tr key={banner.id} className="whitespace-nowrap hover:bg-gray-50/80">
                        <td className="py-3 pr-4">
                          {banner.imageUrl ? (
                            <img src={banner.imageUrl} alt={typed(banner.name)} className="h-10 w-16 rounded-lg object-cover" />
                          ) : (
                            <div className={`h-10 w-16 rounded-lg ${banner.previewTone || 'bg-gray-100'}`} />
                          )}
                        </td>
                        <td className="py-3 pr-4 font-medium text-gray-800">{typed(banner.name)}</td>
                        {group.showTypeColumn && (
                          <td className="py-3 pr-4 text-gray-600">
                            {banner.type === 'category_hero'
                              ? (categoryHeroLabels[banner.categorySlug] ?? banner.categorySlug) || 'ยังไม่ได้เลือกหน้าเพจ'
                              : typeLabels[banner.type]}
                            {(banner.type === 'mini_promo_left' || banner.type === 'mini_promo_right') && (
                              <span className="ml-1 text-xs text-gray-400">(ลำดับ {banner.sortOrder})</span>
                            )}
                          </td>
                        )}
                        <td className="py-3 pr-4 text-blue-500">{banner.targetLink}</td>
                        <td className="py-3 pr-4 text-gray-600">{formatDateTime(banner.startDate)}</td>
                        <td className="py-3 pr-4 text-gray-600">{formatDateTime(banner.endDate)}</td>
                        <td className="py-3 pr-4">
                          {banner.status === 'expired' ? (
                            <Badge variant="neutral">หมดอายุ</Badge>
                          ) : (
                            <div className="flex items-center gap-2">
                              <Toggle checked={banner.status === 'active'} onChange={() => toggleActive(banner)} />
                              {banner.active && new Date(banner.startDate) > new Date() && <Badge variant="warning">รอถึงเวลา</Badge>}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/manage/banners/${banner.id}/edit`}
                              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                              aria-label="แก้ไข"
                            >
                              <FiEdit2 size={16} />
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDelete(banner)}
                              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-rose-500"
                              aria-label="ลบ"
                            >
                              <FiTrash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )
      })}
    </main>
  )
}
