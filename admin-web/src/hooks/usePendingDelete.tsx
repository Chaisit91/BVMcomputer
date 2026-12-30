import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { FiCheckCircle } from 'react-icons/fi'
import { api } from '../lib/api'

interface PendingDelete {
  id: number
  message: string
  performDelete: () => Promise<unknown>
  /** Puts the row back in the list. */
  onUndo: () => void
  timer: ReturnType<typeof setTimeout>
}

type ScheduleDeleteFn = (message: string, performDelete: () => Promise<unknown>, onUndo: () => void) => void

const PendingDeleteContext = createContext<ScheduleDeleteFn | null>(null)

const UNDO_WINDOW_MS = 5000

// Lightweight "undo" for in-place deletes (row stays removed from view
// immediately, the real DELETE call is only fired after this window) instead
// of a full soft-delete/trash-bin system. Each delete has its own notice and timer.
export function PendingDeleteProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<PendingDelete[]>([])
  const waiting = useRef(new Map<number, PendingDelete>())
  const nextId = useRef(0)

  const take = useCallback((id: number) => {
    const entry = waiting.current.get(id)
    waiting.current.delete(id)
    setShown((rows) => rows.filter((row) => row.id !== id))
    return entry
  }, [])

  const scheduleDelete = useCallback<ScheduleDeleteFn>(
    (message, performDelete, onUndo) => {
      const id = nextId.current++
      const timer = setTimeout(() => {
        take(id)
        // Refused by the server: the row comes back, and FailureToast shows the reason.
        performDelete().catch((error) => {
          onUndo()
          throw error
        })
      }, UNDO_WINDOW_MS)
      const entry = { id, message, performDelete, onUndo, timer }
      waiting.current.set(id, entry)
      setShown((rows) => [...rows, entry])
    },
    [take],
  )

  // Closing or reloading the page inside the undo window still deletes: keepalive lets the request outlive the page.
  useEffect(() => {
    const flush = () => {
      if (waiting.current.size === 0) return
      api.defaults.adapter = 'fetch'
      api.defaults.fetchOptions = { keepalive: true }
      for (const { timer, performDelete } of waiting.current.values()) {
        clearTimeout(timer)
        performDelete().catch(() => {})
      }
      waiting.current.clear()
      setShown([])
    }
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  const handleUndo = (id: number) => {
    const entry = take(id)
    if (!entry) return
    clearTimeout(entry.timer)
    entry.onUndo()
  }

  return (
    <PendingDeleteContext.Provider value={scheduleDelete}>
      {children}
      {shown.length > 0 && (
        <div className="fixed bottom-6 right-6 z-50 space-y-2">
          {shown.map((entry) => (
            <div key={entry.id} className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-xl">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-500">
                <FiCheckCircle size={18} />
              </span>
              <p className="text-sm font-medium text-gray-800">{entry.message}</p>
              <button type="button" onClick={() => handleUndo(entry.id)} className="text-sm font-semibold text-rose-500 hover:text-rose-600">
                เลิกทำ
              </button>
            </div>
          ))}
        </div>
      )}
    </PendingDeleteContext.Provider>
  )
}

export function useScheduleDelete(): ScheduleDeleteFn {
  const ctx = useContext(PendingDeleteContext)
  if (!ctx) throw new Error('useScheduleDelete must be used within PendingDeleteProvider')
  return ctx
}
