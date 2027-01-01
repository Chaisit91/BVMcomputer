import { useEffect, useMemo, useRef, useState } from 'react'
import { useConfirm } from '../../hooks/useConfirmDialog'
import { useScheduleDelete } from '../../hooks/usePendingDelete'
import { FiFileText, FiLink, FiPaperclip, FiSearch, FiSend, FiTrash2, FiUsers, FiX } from 'react-icons/fi'
import { HiMegaphone } from 'react-icons/hi2'
import { formatDateTime } from '../../lib/formatDate'
import { matchesSearchText } from '../../lib/textSearch'
import { deleteAnnouncement, getAnnouncements, markAnnouncementsSeen, postAnnouncement } from '../../services/announcement.service'
import { useAppSelector } from '../../store/hooks'
import { adminRoleMeta, type AdminRole } from '../../types/admin'
import type { Announcement, AnnouncementAttachment } from '../../types/announcement'
import { typed } from '../../i18n'

type LoadStatus = 'loading' | 'error' | 'success'
type TargetDepartment = AdminRole | 'all'
// 'global' = broadcast to every department (department: null); otherwise a specific department.
type FilterValue = 'all' | 'global' | AdminRole

const departmentOptions: AdminRole[] = ['inventory_manager', 'sales_staff', 'content_moderator']
const MAX_LENGTH = 2000

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function timeAgo(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'เมื่อสักครู่'
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`
  const days = Math.floor(hours / 24)
  return days < 7 ? `${days} วันที่แล้ว` : formatDateTime(iso)
}

const isImage = (attachment: AnnouncementAttachment) => attachment.contentType.startsWith('image/')

function Avatar({ name, tone }: { name: string; tone: string }) {
  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${tone}`}>
      {getInitials(name)}
    </span>
  )
}

export function AnnouncementsPage() {
  const currentUser = useAppSelector((state) => state.auth.user)
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [draft, setDraft] = useState('')
  const [link, setLink] = useState('')
  const [showLink, setShowLink] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState('')
  const [targetDepartment, setTargetDepartment] = useState<TargetDepartment>('all')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterValue>('all')

  const canPost = currentUser?.role === 'super_admin' || Boolean(currentUser?.isTeamLead)
  const isSuperAdmin = currentUser?.role === 'super_admin'
  const myName = currentUser?.name ?? ''

  const canDelete = (announcement: Announcement) =>
    announcement.authorId === currentUser?.id ||
    isSuperAdmin ||
    (Boolean(currentUser?.isTeamLead) && announcement.department === currentUser?.role)

  // Only offer filter pills for departments that actually have announcements
  // right now — an empty filter option is dead weight, not a real choice.
  const filterOptions = useMemo(() => {
    const departmentsPresent = departmentOptions.filter((role) => announcements.some((a) => a.department === role))
    const hasGlobal = announcements.some((a) => !a.department)
    const options: { value: FilterValue; label: string }[] = [{ value: 'all', label: 'ทั้งหมด' }]
    if (hasGlobal) options.push({ value: 'global', label: 'ทุกแผนก' })
    departmentsPresent.forEach((role) => options.push({ value: role, label: adminRoleMeta[role].label }))
    return options
  }, [announcements])

  const filterCounts = useMemo(() => {
    const counts: Partial<Record<FilterValue, number>> = { all: announcements.length }
    for (const announcement of announcements) {
      const key: FilterValue = announcement.department ?? 'global'
      counts[key] = (counts[key] ?? 0) + 1
    }
    return counts
  }, [announcements])

  const visibleAnnouncements = useMemo(
    () =>
      announcements
        .filter((a) => {
          if (filter === 'all') return true
          if (filter === 'global') return !a.department
          return a.department === filter
        })
        .filter((a) => matchesSearchText(search, a.content, a.authorName)),
    [announcements, filter, search],
  )

  useEffect(() => {
    let cancelled = false

    getAnnouncements()
      .then((result) => {
        if (!cancelled) {
          setAnnouncements(result)
          setStatus('success')
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    markAnnouncementsSeen().catch(() => {})

    return () => {
      cancelled = true
    }
  }, [])

  const addFiles = (picked: FileList | null) => {
    if (!picked) return
    setFiles((prev) => [...prev, ...Array.from(picked)].slice(0, 5))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handlePost = async () => {
    const content = draft.trim()
    if (!content || posting) return
    setPosting(true)
    setPostError('')
    try {
      const announcement = await postAnnouncement(
        content,
        isSuperAdmin && targetDepartment !== 'all' ? targetDepartment : null,
        link.trim() || null,
        files,
      )
      setAnnouncements((prev) => [announcement, ...prev])
      setDraft('')
      setLink('')
      setShowLink(false)
      setFiles([])
    } catch {
      setPostError('ส่งประกาศไม่สำเร็จ กรุณาตรวจสอบลิงก์และไฟล์แนบ (ไม่เกิน 5 ไฟล์ ไฟล์ละ 10MB) แล้วลองใหม่')
    } finally {
      setPosting(false)
    }
  }

  const confirm = useConfirm()
  const scheduleDelete = useScheduleDelete()

  const handleDelete = async (id: string) => {
    if (!(await confirm('ยืนยันลบประกาศนี้?'))) return
    const removed = announcements.find((item) => item.id === id)
    setAnnouncements((prev) => prev.filter((item) => item.id !== id))
    scheduleDelete(
      'ลบประกาศสำเร็จ',
      () =>
        deleteAnnouncement(id).catch((error: any) => {
          // Someone else already deleted it (or it's gone for any other
          // reason) — the end state the user wants is the same either way.
          if (error?.response?.status !== 404) window.alert('ลบประกาศไม่สำเร็จ กรุณาลองใหม่')
        }),
      () => {
        if (removed) setAnnouncements((prev) => [...prev, removed].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
      },
    )
  }

  if (status === 'loading') {
    return <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-rose-500">
        โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่
      </div>
    )
  }

  const audienceHint = isSuperAdmin
    ? targetDepartment === 'all'
      ? 'ประกาศนี้จะส่งถึงทุกแผนก'
      : `ประกาศนี้จะส่งถึงเฉพาะ${adminRoleMeta[targetDepartment].label}`
    : 'ประกาศนี้จะส่งถึงเฉพาะทีมของคุณ และผู้ดูแลสูงสุด'

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-6">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <HiMegaphone size={22} />
          </span>
          <div>
            <h1 className="text-xl font-bold text-gray-900">ประกาศ</h1>
            <p className="text-sm text-gray-400">ข่าวสารและคำสั่งงานภายในองค์กร</p>
          </div>
        </div>
        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">{announcements.length} รายการ</span>
      </header>

      {canPost && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void handlePost()
          }}
          className="card p-4 sm:p-5"
        >
          <div className="flex gap-3">
            <Avatar name={myName || 'ฉัน'} tone="bg-rose-500" />
            <div className="min-w-0 flex-1 space-y-3">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value.slice(0, MAX_LENGTH))}
                placeholder="เขียนประกาศ..."
                rows={3}
                className="w-full resize-y rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:bg-white focus:ring-2 focus:ring-rose-100"
              />

              {showLink && (
                <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 focus-within:border-rose-400 focus-within:ring-2 focus-within:ring-rose-100">
                  <FiLink size={14} className="shrink-0 text-gray-400" />
                  <input
                    type="url"
                    value={link}
                    onChange={(event) => setLink(event.target.value)}
                    placeholder="https://..."
                    aria-label="ลิงก์แนบ"
                    className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
                  />
                </div>
              )}

              {files.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {files.map((file, index) => (
                    <li key={`${file.name}-${index}`} className="flex max-w-full items-center gap-2 rounded-lg bg-gray-100 py-1.5 pl-3 pr-2 text-xs text-gray-600">
                      <FiFileText size={13} className="shrink-0 text-gray-400" />
                      <span className="truncate">{typed(file.name)}</span>
                      <span className="shrink-0 text-gray-400">{formatFileSize(file.size)}</span>
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
                        className="shrink-0 rounded p-0.5 text-gray-400 hover:bg-gray-200 hover:text-rose-500"
                        aria-label="เอาไฟล์นี้ออก"
                      >
                        <FiX size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {postError && <p role="alert" className="text-xs text-rose-500">{postError}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3">
                <div className="flex flex-wrap items-center gap-1">
                  <input ref={fileInputRef} type="file" multiple onChange={(event) => addFiles(event.target.files)} className="hidden" id="announcement-files" />
                  <label
                    htmlFor="announcement-files"
                    title="แนบไฟล์ (สูงสุด 5 ไฟล์ ไฟล์ละไม่เกิน 10MB)"
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium hover:bg-gray-100 ${files.length ? 'text-rose-500' : 'text-gray-500'}`}
                  >
                    <FiPaperclip size={15} />
                    แนบไฟล์{files.length > 0 && ` (${files.length}/5)`}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowLink((value) => !value)}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium hover:bg-gray-100 ${showLink || link ? 'text-rose-500' : 'text-gray-500'}`}
                  >
                    <FiLink size={15} />
                    แนบลิงก์
                  </button>
                  {isSuperAdmin && (
                    <label className="ml-1 flex items-center gap-1.5 text-xs text-gray-500">
                      <FiUsers size={15} />
                      <select
                        value={targetDepartment}
                        onChange={(event) => setTargetDepartment(event.target.value as TargetDepartment)}
                        aria-label="กลุ่มผู้รับประกาศ"
                        className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-rose-400"
                      >
                        <option value="all">ส่งถึงทุกแผนก</option>
                        {departmentOptions.map((role) => (
                          <option key={role} value={role}>
                            ส่งถึงเฉพาะ{adminRoleMeta[role].label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="hidden text-xs text-gray-400 sm:inline">{audienceHint}</span>
                  {draft.length > MAX_LENGTH * 0.8 && <span className="text-xs text-gray-400">{draft.length}/{MAX_LENGTH}</span>}
                  <button type="submit" disabled={!draft.trim() || posting} className="btn-primary !py-2">
                    <FiSend size={14} />
                    {posting ? 'กำลังส่ง...' : 'ประกาศ'}
                  </button>
                </div>
              </div>
              <p className="text-xs text-gray-400 sm:hidden">{audienceHint}</p>
            </div>
          </div>
        </form>
      )}

      {announcements.length > 0 && (
        <div className="space-y-3">
          <div className="relative">
            <FiSearch size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ค้นหาประกาศ..."
              className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
            />
          </div>
          {filterOptions.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {filterOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFilter(option.value)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium ${
                    filter === option.value ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/30' : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {option.label}
                  <span className={`rounded-full px-1.5 text-xs ${filter === option.value ? 'bg-white/25' : 'bg-gray-100 text-gray-500'}`}>
                    {filterCounts[option.value] ?? 0}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-4">
        {announcements.length === 0 ? (
          <div className="flex flex-col items-center gap-2 card py-16 text-center text-sm text-gray-400">
            <HiMegaphone size={28} className="text-gray-300" />
            ยังไม่มีประกาศ
            {canPost && <span className="text-xs">เขียนประกาศแรกได้ที่ช่องด้านบน</span>}
          </div>
        ) : visibleAnnouncements.length === 0 ? (
          <div className="flex flex-col items-center gap-2 card py-16 text-center text-sm text-gray-400">
            <HiMegaphone size={28} className="text-gray-300" />
            ไม่พบประกาศที่ค้นหา
          </div>
        ) : (
          visibleAnnouncements.map((announcement) => {
            const isFromSuperAdmin = announcement.authorRole === 'super_admin'
            const images = announcement.attachments.filter(isImage)
            const others = announcement.attachments.filter((a) => !isImage(a))
            return (
              <article key={announcement.id} className={`card border-l-4 p-5 ${isFromSuperAdmin ? 'border-l-rose-400' : 'border-l-blue-400'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={announcement.authorName} tone={isFromSuperAdmin ? 'bg-rose-500' : 'bg-blue-500'} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-gray-800">{typed(announcement.authorName)}</p>
                        <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${isFromSuperAdmin ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-600'}`}>
                          {isFromSuperAdmin ? 'ผู้ดูแลระบบ' : 'หัวหน้าแผนก'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400" title={formatDateTime(announcement.createdAt)}>
                        {timeAgo(announcement.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded px-2.5 py-1 text-xs font-medium ${
                        announcement.department ? adminRoleMeta[announcement.department].badgeClass : 'bg-purple-50 text-purple-600'
                      }`}
                    >
                      ถึง: {announcement.department ? adminRoleMeta[announcement.department].label : 'ทุกแผนก'}
                    </span>
                    {canDelete(announcement) && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(announcement.id)}
                        className="rounded-lg p-1.5 text-gray-300 hover:bg-rose-50 hover:text-rose-500"
                        aria-label="ลบประกาศ"
                      >
                        <FiTrash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>

                <p translate="no" className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700">{announcement.content}</p>

                {announcement.linkUrl && (
                  <a
                    href={announcement.linkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-100"
                  >
                    <FiLink size={14} className="shrink-0" />
                    <span className="truncate">{typed(announcement.linkUrl)}</span>
                  </a>
                )}

                {images.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {images.map((image) => (
                      <a key={image.id} href={image.url} target="_blank" rel="noreferrer" title={typed(image.fileName)}>
                        <img src={image.url} alt={typed(image.fileName)} loading="lazy" className="aspect-video w-full rounded-xl border border-gray-100 object-cover" />
                      </a>
                    ))}
                  </div>
                )}

                {others.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {others.map((attachment) => (
                      <li key={attachment.id}>
                        <a
                          href={attachment.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 rounded-lg border border-gray-100 px-3 py-2 text-xs text-gray-600 hover:border-rose-200 hover:text-rose-500"
                        >
                          <FiFileText size={14} className="shrink-0" />
                          <span className="truncate">{typed(attachment.fileName)}</span>
                          <span className="shrink-0 text-gray-400">({formatFileSize(attachment.fileSizeBytes)})</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            )
          })
        )}
      </div>
    </main>
  )
}
