import { api } from '../lib/api'
import { deriveBannerStatus } from '../lib/bannerStatus'
import type { BannerFormValues } from '../schemas/banner.schema'
import type { Banner } from '../types/banner'

// The API speaks UTC ISO timestamps; <input type="datetime-local"> wants yyyy-mm-ddThh:mm
// in the admin's own time zone.
function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function toApi(data: BannerFormValues) {
  return { ...data, startDate: new Date(data.startDate).toISOString(), endDate: new Date(data.endDate).toISOString() }
}

function mapBannerFromApi(raw: any): Banner {
  return {
    id: raw.id,
    name: raw.name,
    type: raw.type,
    targetLink: raw.targetLink,
    startDate: toLocalInput(raw.startDate),
    endDate: toLocalInput(raw.endDate),
    active: raw.active,
    status: deriveBannerStatus(raw.active, raw.endDate),
    tag: raw.tag,
    tagColor: raw.tagColor,
    subtitle: raw.subtitle,
    linkLabel: raw.linkLabel,
    sortOrder: raw.sortOrder,
    categorySlug: raw.categorySlug,
    previewTone: raw.previewTone,
    imageUrl: raw.imageUrl,
    imageWidth: raw.imageWidth,
    imageHeight: raw.imageHeight,
    imageFormat: raw.imageFormat,
  }
}

export function getBanners(): Promise<Banner[]> {
  return api.get('/banners').then((res) => res.data.map(mapBannerFromApi))
}

export function getBannerDetail(id: string): Promise<Banner | null> {
  return api
    .get(`/banners/${id}`)
    .then((res) => mapBannerFromApi(res.data))
    .catch(() => null)
}

export function saveBanner(id: string, data: BannerFormValues): Promise<void> {
  return api.put(`/banners/${id}`, toApi(data)).then(() => undefined)
}

export function createBanner(data: BannerFormValues): Promise<{ id: string }> {
  return api.post('/banners', toApi(data)).then((res) => ({ id: res.data.id }))
}

export function updateBannerActive(id: string, active: boolean): Promise<void> {
  return api.put(`/banners/${id}`, { active }).then(() => undefined)
}

export function deleteBanner(id: string): Promise<void> {
  return api.delete(`/banners/${id}`).then(() => undefined)
}

export function uploadBannerImage(id: string, file: File): Promise<void> {
  const form = new FormData()
  form.append('file', file)
  return api.post(`/banners/${id}/image`, form).then(() => undefined)
}

export function deleteBannerImage(id: string): Promise<void> {
  return api.delete(`/banners/${id}/image`).then(() => undefined)
}
