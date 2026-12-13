import { Router } from 'express'

export const categoryRouter = Router()

// Matches frontendweb's Category type (id/name/slug/icon) — our real 12
// sellable categories only. frontendweb's homepage mock also lists
// keyboard/mouse/headset/monitor/accessory, but those are purely decorative
// nav tiles with no backing catalog data anywhere in our system (confirmed:
// ProductCategorySlug, the type everything else — wishlist, product grids —
// is keyed off, doesn't include them either), so they're deliberately left out.
//
// `icon` is a *different*, narrower vocabulary than `slug` (CategoryIconKey,
// see frontendweb/src/types/index.ts) — it has no "desktop-pc"/"pc-sets" key
// at all, so both bundle rows below point `icon` at the closest existing one
// (a desktop tower, and a generic box for a bundled set) instead of the slug
// itself. categoryIcons[icon] is a plain object lookup in frontendweb, so an
// unmapped key there renders `undefined` as a component and crashes the page.
const categories = [
  { id: 'cpu', name: 'ซีพียู', slug: 'cpu', icon: 'cpu' },
  { id: 'gpu', name: 'การ์ดจอ', slug: 'gpu', icon: 'gpu' },
  { id: 'motherboard', name: 'เมนบอร์ด', slug: 'motherboard', icon: 'motherboard' },
  { id: 'ram', name: 'แรม', slug: 'ram', icon: 'ram' },
  { id: 'storage', name: 'หน่วยเก็บข้อมูล', slug: 'storage', icon: 'storage' },
  { id: 'psu', name: 'พาวเวอร์ซัพพลาย', slug: 'psu', icon: 'psu' },
  { id: 'case', name: 'เคสคอมพิวเตอร์', slug: 'case', icon: 'case' },
  { id: 'air-cooler', name: 'ซิงค์ลม', slug: 'air-cooler', icon: 'cooling' },
  { id: 'liquid-cooler', name: 'ชุดน้ำ', slug: 'liquid-cooler', icon: 'cooling' },
  { id: 'cooling', name: 'พัดลม', slug: 'cooling', icon: 'cooling' },
  { id: 'desktop-pc', name: 'คอมพิวเตอร์ตั้งโต๊ะ', slug: 'desktop-pc', icon: 'desktop' },
  { id: 'pc-sets', name: 'คอมพิวเตอร์เซ็ตโปรโมชั่น', slug: 'pc-sets', icon: 'accessory' },
]

categoryRouter.get('/', (_req, res) => {
  res.json(categories)
})
