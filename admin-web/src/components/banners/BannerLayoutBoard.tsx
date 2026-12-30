import { useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from 'react'
import { FiChevronLeft, FiChevronRight, FiEdit2, FiImage, FiPlus, FiRefreshCw, FiTrash2, FiUploadCloud, FiX } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { createBanner, updateBannerSortOrder, uploadBannerImage } from '../../services/banner.service'
import type { Banner, BannerType } from '../../types/banner'
import { typed } from '../../i18n'

/**
 * A map of the storefront's homepage, top to bottom: every place a banner can go is a box you click
 * (or drop a picture on). A new banner gets its name, dates and slide order on its own, so putting up a
 * picture needs no form. Each box says which slide it is, in the order customers see them.
 */

const MAX_BYTES = 5 * 1024 * 1024
// The database still needs an end date; it no longer hides anything, so a far one is stored.
const TEN_YEARS_MS = 10 * 365 * 24 * 60 * 60 * 1000

interface Place {
  type: BannerType
  categorySlug?: string
  /** Short label: "สไลด์" for sliders, used in the auto name and the number badge. */
  label: string
  /** Shape of the box, the same shape the storefront crops to. */
  aspect: string
  /** Picture size to design at. */
  size: string
  /** The storefront shows only the first one. */
  single?: boolean
  /** The storefront prints the banner's name over the picture, so it has to be typed. */
  needsTitle?: boolean
}

interface Section {
  key: string
  title: string
  where: string
  places: Place[]
}

const homeSections: Section[] = [
  {
    key: 'hero',
    title: 'แบนเนอร์ใหญ่บนสุด (Hero)',
    where: 'ภาพแรกที่ลูกค้าเห็นเมื่อเปิดเว็บ เลื่อนสลับกันเองทีละสไลด์',
    places: [{ type: 'hero', label: 'สไลด์', aspect: 'aspect-[3/1]', size: '2400 × 800 px' }],
  },
  {
    key: 'promo',
    title: 'การ์ดโปรโมชั่นใต้แบนเนอร์ใหญ่',
    where: 'แถวการ์ด 3 ใบใต้แบนเนอร์ใหญ่ ถ้ามีมากกว่า 3 ใบจะเลื่อนสลับให้เอง',
    places: [{ type: 'promo', label: 'การ์ด', aspect: 'aspect-[414/241]', size: '1242 × 723 px', needsTitle: true }],
  },
  {
    key: 'mini',
    title: 'กล่องโปรโมชั่นคู่ ซ้าย-ขวา',
    where: 'กล่องใหญ่ 2 กล่องกลางหน้าแรก ใต้สินค้ายอดนิยม แต่ละกล่องเลื่อนสไลด์แยกกัน',
    places: [
      { type: 'mini_promo_left', label: 'กล่องซ้าย สไลด์', aspect: 'aspect-[636/365]', size: '1272 × 730 px', needsTitle: true },
      { type: 'mini_promo_right', label: 'กล่องขวา สไลด์', aspect: 'aspect-[636/365]', size: '1272 × 730 px', needsTitle: true },
    ],
  },
  {
    key: 'image',
    title: 'กล่องภาพคู่ ซ้าย-ขวา',
    where: 'ภาพ 2 กล่องระหว่าง "คอมเซ็ตแนะนำ" กับ "สินค้ามาใหม่" ตำแหน่งละ 1 ภาพ',
    places: [
      { type: 'image_banner_left', label: 'ภาพซ้าย', aspect: 'aspect-[3.57/1]', size: '1428 × 400 px', single: true },
      { type: 'image_banner_right', label: 'ภาพขวา', aspect: 'aspect-[3.57/1]', size: '1428 × 400 px', single: true },
    ],
  },
  {
    key: 'wide',
    title: 'แบนเนอร์ยาวเต็มความกว้าง',
    where: 'แถบภาพยาวระหว่าง "สินค้าขายดี" กับ "บทความและรีวิว" มีได้ 1 ภาพ',
    places: [{ type: 'wide_banner', label: 'แบนเนอร์ยาว', aspect: 'aspect-[1440/210]', size: '2880 × 420 px', single: true }],
  },
]

const pagePlaces: { slug: string; name: string }[] = [
  { slug: 'build', name: 'จัดสเปคคอม' },
  { slug: 'cpu', name: 'ซีพียู' },
  { slug: 'gpu', name: 'การ์ดจอ' },
  { slug: 'motherboard', name: 'เมนบอร์ด' },
  { slug: 'ram', name: 'แรม' },
  { slug: 'storage', name: 'ฮาร์ดดิสก์ และ เอสเอสดี' },
  { slug: 'psu', name: 'พาวเวอร์ซัพพลาย' },
  { slug: 'case', name: 'เคส' },
  { slug: 'air-cooler', name: 'ซิงค์ลม' },
  { slug: 'liquid-cooler', name: 'ชุดน้ำ' },
  { slug: 'cooling', name: 'พัดลม' },
  { slug: 'pc-sets', name: 'คอมพิวเตอร์เซตโปรโมชั่น' },
]

/** Same order as the storefront: sortOrder ascending, then the newest start date first. */
function inStoreOrder(list: Banner[]) {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder || new Date(b.startDate).getTime() - new Date(a.startDate).getTime())
}

/** Shown while its switch is on — banners never expire on a date. */
const isLive = (banner: Banner) => banner.status === 'active'

interface Props {
  banners: Banner[]
  /** Fetch the list again after something was added, moved or had its picture changed. */
  onChanged: () => Promise<void>
  onDelete: (banner: Banner) => void
  onNotice: (type: 'success' | 'error', message: string) => void
}

interface TitleRequest {
  place: Place
  file: File
  previewUrl: string
}

export function BannerLayoutBoard({ banners, onChanged, onDelete, onNotice }: Props) {
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [titleRequest, setTitleRequest] = useState<TitleRequest | null>(null)

  const listFor = (place: Place) =>
    inStoreOrder(banners.filter((b) => b.type === place.type && (place.categorySlug === undefined || b.categorySlug === place.categorySlug)))

  const placeKey = (place: Place) => `${place.type}:${place.categorySlug ?? ''}`

  const checkFile = (file: File) => {
    if (!file.type.startsWith('image/')) return 'ไฟล์นี้ไม่ใช่รูปภาพ'
    if (file.size > MAX_BYTES) return 'รูปใหญ่เกิน 5MB กรุณาย่อขนาดก่อน'
    return null
  }

  const create = async (place: Place, file: File, title?: string, link?: string) => {
    const list = listFor(place)
    const now = new Date()
    setBusyKey(placeKey(place))
    try {
      const { id } = await createBanner({
        name: title?.trim() || `${place.label} ${list.length + 1}`,
        type: place.type,
        targetLink: link?.trim() ?? '',
        startDate: now.toISOString(),
        endDate: new Date(now.getTime() + TEN_YEARS_MS).toISOString(),
        active: true,
        tag: '',
        tagColor: '',
        subtitle: '',
        linkLabel: '',
        // After every slide already there.
        sortOrder: list.reduce((max, b) => Math.max(max, b.sortOrder), 0) + 1,
        categorySlug: place.categorySlug ?? '',
        previewTone: '',
      })
      await uploadBannerImage(id, file)
      await onChanged()
      onNotice('success', 'เพิ่มรูปขึ้นเว็บแล้ว')
    } catch {
      onNotice('error', 'เพิ่มรูปไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setBusyKey(null)
    }
  }

  const addPicture = (place: Place, file: File) => {
    const problem = checkFile(file)
    if (problem) return onNotice('error', problem)
    if (place.needsTitle) setTitleRequest({ place, file, previewUrl: URL.createObjectURL(file) })
    else void create(place, file)
  }

  const replacePicture = async (place: Place, banner: Banner, file: File) => {
    const problem = checkFile(file)
    if (problem) return onNotice('error', problem)
    setBusyKey(placeKey(place))
    try {
      await uploadBannerImage(banner.id, file)
      await onChanged()
      onNotice('success', 'เปลี่ยนรูปแล้ว')
    } catch {
      onNotice('error', 'เปลี่ยนรูปไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setBusyKey(null)
    }
  }

  /** Swap with the neighbour, then number the whole slider 1..n so the order is stored exactly. */
  const move = async (place: Place, index: number, step: -1 | 1) => {
    const list = listFor(place)
    const target = index + step
    if (target < 0 || target >= list.length) return
    const next = [...list]
    ;[next[index], next[target]] = [next[target], next[index]]
    setBusyKey(placeKey(place))
    try {
      await Promise.all(next.map((b, i) => (b.sortOrder === i + 1 ? null : updateBannerSortOrder(b.id, i + 1))))
      await onChanged()
    } catch {
      onNotice('error', 'สลับลำดับไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      setBusyKey(null)
    }
  }

  const renderPlace = (place: Place) => {
    const list = listFor(place)
    let liveCount = 0
    const busy = busyKey === placeKey(place)
    const showAdd = !place.single || list.length === 0
    return (
      <div className={`relative grid gap-3 ${place.single ? 'grid-cols-1' : place.type.startsWith('mini_promo') ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'}`}>
        {list.map((banner, index) => {
          const live = isLive(banner)
          if (live) liveCount += 1
          const shownOnSite = live && (!place.single || liveCount === 1)
          const badge = !live
            ? 'ไม่แสดง — ปิดการแสดงอยู่'
            : !shownOnSite
              ? 'ไม่แสดง — ตำแหน่งนี้ใช้ภาพแรกภาพเดียว'
              : place.single
                ? 'กำลังแสดงบนเว็บ'
                : `${place.label}ที่ ${liveCount}`
          return (
            <SlotCard
              key={banner.id}
              place={place}
              banner={banner}
              badge={badge}
              dim={!shownOnSite}
              canMoveBack={!place.single && index > 0}
              canMoveNext={!place.single && index < list.length - 1}
              disabled={busy}
              onMove={(step) => move(place, index, step)}
              onReplace={(file) => replacePicture(place, banner, file)}
              onDelete={() => onDelete(banner)}
            />
          )
        })}
        {showAdd && (
          <AddSlot
            place={place}
            busy={busy}
            label={list.length === 0 ? `วางรูป${place.single ? place.label : `${place.label}แรก`}` : `เพิ่ม${place.label}ที่ ${list.length + 1}`}
            onFile={(file) => addPicture(place, file)}
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="card p-5">
        <p className="text-sm font-semibold text-gray-900">หน้าแรกของเว็บ — เรียงจากบนลงล่างเหมือนหน้าร้านจริง</p>
        <p className="mt-1 text-xs text-gray-500">
          คลิกกรอบเส้นประหรือลากรูปมาวางเพื่อเพิ่มภาพ ภาพจะขึ้นเว็บทันทีและแสดงไปเรื่อยๆ ไม่มีวันหมดอายุ ใช้ลูกศร ‹ › สลับลำดับสไลด์ กด "แก้ไข" เพื่อใส่ลิงก์หรือปิดการแสดง และกดถังขยะเมื่อไม่ใช้แล้ว
        </p>
      </div>

      {homeSections.map((section, sectionIndex) => (
        <section key={section.key} className="card p-5" aria-labelledby={`board-${section.key}`}>
          <div className="mb-4 flex items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-500 text-xs font-bold text-white">
              {sectionIndex + 1}
            </span>
            <div>
              <h2 id={`board-${section.key}`} className="text-base font-bold text-gray-900">{section.title}</h2>
              <p className="text-xs text-gray-500">{section.where}</p>
            </div>
          </div>
          <div className={`grid gap-5 ${section.places.length > 1 ? 'lg:grid-cols-2' : ''}`}>
            {section.places.map((place) => (
              <div key={placeKey(place)}>
                {section.places.length > 1 && <p className="mb-2 text-sm font-semibold text-gray-700">{place.label.replace(' สไลด์', '')}</p>}
                {renderPlace(place)}
                <p className="mt-2 text-xs text-gray-400">ขนาดรูปที่แนะนำ {place.size} · ไม่เกิน 5MB</p>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="card p-5" aria-labelledby="board-pages">
        <div className="mb-4">
          <h2 id="board-pages" className="text-base font-bold text-gray-900">แบนเนอร์หัวหน้าหมวดสินค้า</h2>
          <p className="text-xs text-gray-500">ภาพพื้นหลังบนสุดของแต่ละหน้า หน้าละ 1 ภาพ · ขนาดรูปที่แนะนำ 2400 × 600 px</p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {pagePlaces.map((page) => {
            const place: Place = { type: 'category_hero', categorySlug: page.slug, label: `หน้า${page.name}`, aspect: 'aspect-[4/1]', size: '2400 × 600 px', single: true }
            return (
              <div key={page.slug}>
                <p className="mb-2 text-sm font-semibold text-gray-700">{page.name}</p>
                {renderPlace(place)}
              </div>
            )
          })}
        </div>
      </section>

      {titleRequest && (
        <TitleDialog
          request={titleRequest}
          onCancel={() => {
            URL.revokeObjectURL(titleRequest.previewUrl)
            setTitleRequest(null)
          }}
          onSave={(title, link) => {
            URL.revokeObjectURL(titleRequest.previewUrl)
            setTitleRequest(null)
            void create(titleRequest.place, titleRequest.file, title, link)
          }}
        />
      )}
    </div>
  )
}

function pickFile(onFile: (file: File) => void) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // the same file can be picked again
    if (file) onFile(file)
  }
}

function useDropZone(onFile: (file: File) => void, disabled: boolean) {
  const [over, setOver] = useState(false)
  return {
    over,
    handlers: {
      onDragOver: (event: DragEvent) => {
        if (disabled) return
        event.preventDefault()
        setOver(true)
      },
      onDragLeave: () => setOver(false),
      onDrop: (event: DragEvent) => {
        event.preventDefault()
        setOver(false)
        const file = event.dataTransfer.files?.[0]
        if (file && !disabled) onFile(file)
      },
    },
  }
}

function AddSlot({ place, busy, label, onFile }: { place: Place; busy: boolean; label: string; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const { over, handlers } = useDropZone(onFile, busy)
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => input.current?.click()}
      {...handlers}
      className={`${place.aspect} flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-3 text-center transition ${
        over ? 'border-rose-400 bg-rose-50 text-rose-500' : 'border-gray-200 bg-gray-50 text-gray-400 hover:border-rose-300 hover:bg-rose-50/50 hover:text-rose-500'
      } disabled:cursor-wait disabled:opacity-60`}
    >
      {busy ? <FiRefreshCw size={20} className="animate-spin" /> : over ? <FiUploadCloud size={22} /> : <FiPlus size={22} />}
      <span className="text-sm font-semibold">{busy ? 'กำลังอัปโหลด...' : label}</span>
      {!busy && <span className="text-[11px]">คลิกเพื่อเลือกรูป หรือลากรูปมาวางที่นี่</span>}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={pickFile(onFile)} />
    </button>
  )
}

interface SlotCardProps {
  place: Place
  banner: Banner
  badge: string
  dim: boolean
  canMoveBack: boolean
  canMoveNext: boolean
  disabled: boolean
  onMove: (step: -1 | 1) => void
  onReplace: (file: File) => void
  onDelete: () => void
}

function SlotCard({ place, banner, badge, dim, canMoveBack, canMoveNext, disabled, onMove, onReplace, onDelete }: SlotCardProps) {
  const input = useRef<HTMLInputElement>(null)
  const { over, handlers } = useDropZone(onReplace, disabled)
  return (
    <div className="space-y-2">
      <div
        {...handlers}
        className={`${place.aspect} relative w-full overflow-hidden rounded-xl border ${over ? 'border-rose-400 ring-2 ring-rose-200' : 'border-gray-200'} bg-gray-100`}
      >
        {banner.imageUrl ? (
          <img src={banner.imageUrl} alt={typed(banner.name)} className={`absolute inset-0 h-full w-full object-cover ${dim ? 'opacity-40 grayscale' : ''}`} />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center gap-1.5 text-xs text-gray-400">
            <FiImage size={16} /> ยังไม่มีรูป
          </div>
        )}
        <span
          className={`absolute left-2 top-2 rounded-md px-2 py-1 text-[11px] font-semibold leading-none shadow-sm ${
            dim ? 'bg-gray-700/80 text-white' : 'bg-rose-500 text-white'
          }`}
        >
          {badge}
        </span>
        {over && (
          <div className="absolute inset-0 flex items-center justify-center bg-rose-500/20 text-sm font-semibold text-rose-600">
            วางเพื่อเปลี่ยนรูปนี้
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {(canMoveBack || canMoveNext) && (
          <>
            <IconButton label="เลื่อนไปก่อนหน้า" disabled={disabled || !canMoveBack} onClick={() => onMove(-1)}>
              <FiChevronLeft size={15} />
            </IconButton>
            <IconButton label="เลื่อนไปถัดไป" disabled={disabled || !canMoveNext} onClick={() => onMove(1)}>
              <FiChevronRight size={15} />
            </IconButton>
          </>
        )}
        <span className="min-w-0 flex-1 truncate px-1 text-xs text-gray-500" title={typed(banner.name)}>
          {typed(banner.name)}
        </span>
        <IconButton label="เปลี่ยนรูป" disabled={disabled} onClick={() => input.current?.click()}>
          <FiUploadCloud size={15} />
        </IconButton>
        <Link to={`/manage/banners/${banner.id}/edit`} aria-label="แก้ไข" title="แก้ไขลิงก์ เปิด/ปิดการแสดง และรายละเอียด" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
          <FiEdit2 size={15} />
        </Link>
        <IconButton label="ลบ" disabled={disabled} onClick={onDelete} danger>
          <FiTrash2 size={15} />
        </IconButton>
        <input ref={input} type="file" accept="image/*" className="hidden" onChange={pickFile(onReplace)} />
      </div>
    </div>
  )
}

function IconButton({ label, disabled, onClick, danger, children }: { label: string; disabled?: boolean; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30 ${danger ? 'hover:text-rose-500' : 'hover:text-gray-700'}`}
    >
      {children}
    </button>
  )
}

/** Promo cards and the two promo boxes print their title over the picture, so that one line is asked for. */
function TitleDialog({ request, onCancel, onSave }: { request: TitleRequest; onCancel: () => void; onSave: (title: string, link: string) => void }) {
  const [title, setTitle] = useState('')
  const [link, setLink] = useState('')
  const [tried, setTried] = useState(false)
  const missing = title.trim() === ''
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onCancel}>
      <div role="dialog" aria-modal="true" aria-labelledby="title-dialog-heading" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 id="title-dialog-heading" className="text-base font-bold text-gray-900">ข้อความบนแบนเนอร์</h3>
          <button type="button" aria-label="ปิด" onClick={onCancel} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100">
            <FiX size={18} />
          </button>
        </div>
        <div className={`${request.place.aspect} relative mb-4 overflow-hidden rounded-xl bg-gray-100`}>
          <img src={request.previewUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            setTried(true)
            if (!missing) onSave(title, link)
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="quick-title" className="mb-1 block text-sm font-medium text-gray-700">
              หัวข้อที่แสดงบนภาพ <span className="text-rose-500">*</span>
            </label>
            <input
              id="quick-title"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น การ์ดจอลดสูงสุด 30%"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
            />
            {tried && missing && <p className="mt-1 text-xs text-rose-500">กรุณาใส่หัวข้อ ตำแหน่งนี้แสดงข้อความบนภาพ</p>}
          </div>
          <div>
            <label htmlFor="quick-link" className="mb-1 block text-sm font-medium text-gray-700">กดแล้วไปหน้าไหน (ไม่ใส่ก็ได้)</label>
            <input
              id="quick-link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="เช่น /category/gpu"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onCancel} className="btn-secondary">ยกเลิก</button>
            <button type="submit" className="btn-primary">ขึ้นเว็บเลย</button>
          </div>
        </form>
      </div>
    </div>
  )
}
