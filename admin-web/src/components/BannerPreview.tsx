import { useEffect, useRef, useState } from 'react'
import { FiChevronRight, FiMonitor, FiSmartphone } from 'react-icons/fi'
import type { BannerType } from '../types/banner'

// Copies the storefront's own sizes, crop and text placement (frontendweb components/home/* and
// components/category/CategoryHeroBanner). Drawn at real pixel size, then scaled down to fit, so the
// crop is exactly what customers get. Change both places together.
const DEVICES = {
  desktop: { width: 1504, pad: 32, label: 'คอมพิวเตอร์', icon: FiMonitor },
  mobile: { width: 390, pad: 16, label: 'มือถือ', icon: FiSmartphone },
} as const
type Device = keyof typeof DEVICES

const places: Partial<Record<BannerType, { above: string; below: string }>> = {
  hero: { above: 'เมนูด้านบน', below: 'แถบการ์ดโปรโมชั่น' },
  promo: { above: 'Hero Banner', below: 'หมวดหมู่สินค้า' },
  mini_promo_left: { above: 'สินค้ายอดนิยม', below: 'Special deals' },
  mini_promo_right: { above: 'สินค้ายอดนิยม', below: 'Special deals' },
  category_hero: { above: 'เมนูด้านบน', below: 'ตัวกรองและรายการสินค้า' },
  image_banner_left: { above: 'คอมเซ็ตแนะนำ', below: 'สินค้ามาใหม่' },
  image_banner_right: { above: 'คอมเซ็ตแนะนำ', below: 'สินค้ามาใหม่' },
  wide_banner: { above: 'สินค้าขายดี', below: 'บทความและรีวิว' },
}

// Kept in the storefront's own words whatever the admin's language (`translate="no"` below).
// Heading shown over each page's banner (frontendweb categoryConfigs / BuildHeroBanner).
const heroText: Record<string, [tag: string, title: string, subtitle: string]> = {
  build: ['PC BUILDER', 'จัดสเปคคอม', 'Build It Your Way'],
  cpu: ['CPU', 'CPU', 'The Brain of Your PC'],
  gpu: ['GPU', 'การ์ดจอ', 'Power Every Frame'],
  motherboard: ['MOTHERBOARD', 'เมนบอร์ด', 'The Foundation of Your Build'],
  ram: ['RAM', 'แรม', 'Speed Up Every Task'],
  storage: ['STORAGE', 'ฮาร์ดดิสก์ และ เอสเอสดี', 'Store More, Load Faster'],
  psu: ['PSU', 'พาวเวอร์ซัพพลาย', 'Reliable Power, Every Time'],
  case: ['CASE', 'เคส', 'Build the Perfect Home'],
  'air-cooler': ['AIR COOLER', 'ซิงค์ลม', 'Quiet, Simple, Reliable'],
  'liquid-cooler': ['LIQUID COOLER', 'ชุดน้ำ', 'Stay Cool Under Pressure'],
  cooling: ['FAN', 'พัดลม', 'Keep the Air Moving'],
  'pc-sets': ['PROMOTION', 'คอมพิวเตอร์เซตโปรโมชั่น', 'Great Specs, Better Price'],
}

interface Props {
  type: BannerType
  name: string
  imageUrl?: string | null
  categorySlug?: string
}

function Neighbour({ text, height = 64 }: { text: string; height?: number }) {
  return (
    <div className="flex w-full items-center justify-center rounded-[16px] border-2 border-dashed border-slate-200 bg-white text-xl text-slate-300" style={{ height }}>
      {text}
    </div>
  )
}

const Dots = () => (
  <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
    <span className="h-2.5 w-7 rounded-full bg-[#e2001a]" />
    <span className="h-2.5 w-2.5 rounded-full bg-white/60" />
    <span className="h-2.5 w-2.5 rounded-full bg-white/60" />
  </div>
)

export function BannerPreview({ type, name, imageUrl, categorySlug = '' }: Props) {
  const [device, setDevice] = useState<Device>('desktop')
  const frame = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ scale: 0.5, height: 300 })
  const { width, pad } = DEVICES[device]
  const mobile = device === 'mobile'
  const inner = width - pad * 2

  useEffect(() => {
    const fit = () => {
      if (!frame.current || !stage.current) return
      const scale = Math.min(1, frame.current.clientWidth / width)
      setSize({ scale, height: stage.current.offsetHeight * scale })
    }
    const observer = new ResizeObserver(fit)
    if (frame.current) observer.observe(frame.current)
    if (stage.current) observer.observe(stage.current)
    return () => observer.disconnect()
  }, [width])

  const title = name || 'ชื่อแบนเนอร์'
  const photo = imageUrl && <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
  const box = 'relative overflow-hidden bg-gradient-to-br from-zinc-700 to-zinc-900'

  const banner = () => {
    switch (type) {
      case 'promo': {
        const cardWidth = mobile ? inner : (inner - 48) / 3
        return (
          <div className="flex gap-6 overflow-hidden">
            <div className={`${box} flex shrink-0 items-end rounded-[16px] px-6 py-5`} style={{ width: cardWidth, height: mobile ? cardWidth * (241 / 414) : 241 }}>
              {photo}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <div className="relative">
                <p translate="no" className="line-clamp-2 text-xl font-bold leading-snug text-white">{title}</p>
                <p className="mt-2.5 flex items-center text-sm font-medium text-white/85">
                  ดูเพิ่มเติม <FiChevronRight size={15} />
                </p>
              </div>
            </div>
            {!mobile && [1, 2].map((n) => <Neighbour key={n} text="การ์ดอื่น" height={241} />)}
          </div>
        )
      }
      case 'mini_promo_left':
      case 'mini_promo_right': {
        const own = (
          <div className={`${box} flex flex-1 items-center rounded-[18px] pb-11 shadow-md`} style={{ height: mobile ? 176 : 365 }}>
            {photo}
            <div className={`relative ${mobile ? 'max-w-[68%] px-8' : 'max-w-[70%] px-12'}`}>
              <p className={`font-bold leading-snug text-white ${mobile ? 'text-lg' : 'text-2xl'}`}>{title.split('|').join('')}</p>
            </div>
            <Dots />
          </div>
        )
        if (mobile) return own
        const other = <div className="flex-1"><Neighbour text={type === 'mini_promo_left' ? 'กล่องขวา' : 'กล่องซ้าย'} height={365} /></div>
        return <div className="flex gap-4">{type === 'mini_promo_left' ? <>{own}{other}</> : <>{other}{own}</>}</div>
      }
      case 'image_banner_left':
      case 'image_banner_right': {
        const own = <div className={`${box} aspect-[3.57/1] flex-1 rounded-[12px] shadow-md`}>{photo}</div>
        if (mobile) return own
        const other = <div className="flex-1"><Neighbour text={type === 'image_banner_left' ? 'กล่องขวา' : 'กล่องซ้าย'} height={(inner - 20) / 2 / 3.57} /></div>
        return <div className="flex gap-5">{type === 'image_banner_left' ? <>{own}{other}</> : <>{other}{own}</>}</div>
      }
      case 'wide_banner':
        return <div className={`${box} rounded-[10px] shadow-sm`} style={{ height: mobile ? 130 : 210 }}>{photo}</div>
      case 'category_hero': {
        // The spec-check guide shows its posters whole, at their own shape.
        if (categorySlug === 'spec-guide')
          return imageUrl ? <img src={imageUrl} alt="" className="mx-auto w-full max-w-[760px] rounded-[16px]" /> : <Neighbour text="ภาพโปสเตอร์" height={480} />
        // The upgrade page shows the picture whole, beside its text on white; phones show the text only.
        if (categorySlug === 'upgrade-pc')
          return (
            <div className="flex items-center justify-between rounded-[16px] border border-red-100 bg-gradient-to-br from-white to-red-50 px-12 py-10" style={{ height: 304 }}>
              <div className="space-y-3">
                <p translate="no" className="text-[38px] font-extrabold leading-[1.1] text-[#0b1220]">
                  อัปเกรด<span translate="no" className="text-[#e2001a]">คอมเก่า</span>
                </p>
                <p translate="no" className="text-lg font-semibold text-[#0b1220]">มีคอมอยู่แล้ว แต่อยากแรงขึ้น?</p>
              </div>
              {!mobile && (imageUrl ? <img src={imageUrl} alt="" className="h-[222px] w-[46%] object-contain object-bottom" /> : <div className="w-[46%]"><Neighbour text="รูปของคุณ" height={222} /></div>)}
            </div>
          )
        const [tag, heading, subtitle] = heroText[categorySlug] ?? ['หมวด', 'ชื่อหน้า', '']
        return (
          <div className={`${box} rounded-[16px] ${mobile ? 'px-6 py-14' : 'px-12 py-16'}`}>
            {photo}
            {imageUrl && <div className="absolute inset-0 bg-gradient-to-r from-[#0b1220]/90 via-[#0b1220]/60 to-transparent" />}
            <div className="relative flex max-w-xl flex-col gap-3">
              <span translate="no" className="w-fit rounded-full bg-[#e2001a] px-3 py-1 text-xs font-semibold text-white">{tag}</span>
              <p translate="no" className={`font-extrabold leading-none text-white ${mobile ? 'text-4xl' : 'text-5xl'}`}>
                {heading}
                <span className={`mt-1 block font-semibold uppercase tracking-wide text-slate-300 ${mobile ? 'text-lg' : 'text-xl'}`}>{subtitle}</span>
              </p>
              <span className="h-4 w-full rounded bg-white/15" />
              <span className="h-4 w-2/3 rounded bg-white/15" />
            </div>
          </div>
        )
      }
      default:
        return (
          <div className={`${box} rounded-[16px]`} style={{ height: mobile ? 396 : 456 }}>
            {photo}
            <Dots />
          </div>
        )
    }
  }

  const place = places[type] ?? places.hero!
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-gray-400">
          ขนาดและการครอปเท่ากับหน้าร้านจริง{!imageUrl && ' (ยังไม่มีรูป แสดงพื้นสีเทาแทน)'}
        </p>
        <div role="group" aria-label="ขนาดจอตัวอย่าง" className="flex rounded-xl bg-gray-100 p-1">
          {(Object.keys(DEVICES) as Device[]).map((key) => {
            const { label, icon: Icon } = DEVICES[key]
            return (
              <button
                key={key}
                type="button"
                aria-pressed={device === key}
                onClick={() => setDevice(key)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${device === key ? 'bg-white text-rose-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
              >
                <Icon size={13} />
                {label}
              </button>
            )
          })}
        </div>
      </div>
      <div ref={frame} className={`overflow-hidden rounded-xl border border-gray-200 bg-slate-50 ${mobile ? 'mx-auto max-w-[390px]' : ''}`} style={{ height: size.height }}>
        <div ref={stage} data-testid="banner-stage" className="space-y-6 py-6" style={{ width, paddingInline: pad, transform: `scale(${size.scale})`, transformOrigin: 'top left' }}>
          <Neighbour text={place.above} />
          {banner()}
          <Neighbour text={place.below} />
        </div>
      </div>
    </div>
  )
}
