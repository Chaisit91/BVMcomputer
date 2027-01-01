import { useCallback, useEffect, useState } from 'react'
import { useConfirm } from '../../../hooks/useConfirmDialog'
import { useScheduleDelete } from '../../../hooks/usePendingDelete'
import { BannerLayoutBoard } from '../../../components/banners/BannerLayoutBoard'
import { Toast, type ToastMessage } from '../../../components/ui/Toast'
import { deleteBanner, getBanners } from '../../../services/banner.service'
import type { Banner } from '../../../types/banner'
import { typed } from '../../../i18n'

type LoadStatus = 'loading' | 'error' | 'success'

/**
 * Banners are managed on a map of the storefront: click a spot and choose a picture. Links, dates and
 * the on/off switch for one banner are on its edit page (the pencil under each picture).
 */
export function BannerListPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [banners, setBanners] = useState<Banner[]>([])
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const dismissToast = useCallback(() => setToast(null), [])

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

  const reload = async () => {
    setBanners(await getBanners())
  }

  const confirm = useConfirm()
  const scheduleDelete = useScheduleDelete()

  const handleDelete = async (banner: Banner) => {
    if (!(await confirm(`ยืนยันการลบแบนเนอร์ "${typed(banner.name) || typed('ไม่มีชื่อ')}"?`))) return
    setBanners((prev) => prev.filter((item) => item.id !== banner.id))
    scheduleDelete(`ลบแบนเนอร์ "${typed(banner.name) || typed('ไม่มีชื่อ')}" สำเร็จ`, () => deleteBanner(banner.id), () => {
      setBanners((prev) => [...prev, banner])
    })
  }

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
        <p className="text-sm text-gray-400">คลิกตำแหน่งบนแผนผังแล้วเลือกรูป ภาพจะขึ้นเว็บทันทีโดยไม่ต้องกรอกฟอร์ม</p>
      </div>

      <BannerLayoutBoard
        banners={banners}
        onChanged={reload}
        onDelete={handleDelete}
        onNotice={(type, message) => setToast({ type, message })}
      />

      {toast && <Toast toast={toast} onDismiss={dismissToast} />}
    </main>
  )
}
