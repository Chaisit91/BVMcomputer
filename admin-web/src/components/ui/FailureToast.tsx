import { isAxiosError } from 'axios'
import { useCallback, useEffect, useState } from 'react'
import { Toast, type ToastMessage } from './Toast'

// Any save, delete, upload or send that failed without its page showing why ends up here,
// so a button never just does nothing. Pages that show their own error are not repeated.
export function FailureToast() {
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null)
  const dismiss = useCallback(() => setToast(null), [])

  useEffect(() => {
    const show = (event: PromiseRejectionEvent) => {
      const error = event.reason
      if (!isAxiosError(error) || error.config?.method === 'get') return
      const said = (error.response?.data as { message?: string } | undefined)?.message
      const message = said ?? (error.response ? 'ทำรายการไม่สำเร็จ กรุณาลองใหม่' : 'เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่')
      setToast({ type: 'error', message, id: Date.now() })
    }
    window.addEventListener('unhandledrejection', show)
    return () => window.removeEventListener('unhandledrejection', show)
  }, [])

  return toast && <Toast key={toast.id} toast={toast} onDismiss={dismiss} />
}
