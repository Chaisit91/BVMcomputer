import { locale, typed } from '../../../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  FiArrowUp,
  FiCheck,
  FiCopy,
  FiFile,
  FiImage,
  FiMessageCircle,
  FiPackage,
  FiPaperclip,
  FiSearch,
  FiSend,
  FiX,
} from 'react-icons/fi'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Avatar } from '../../../components/ui/Avatar'
import { canAccess } from '../../../lib/permissions'
import { useAppSelector } from '../../../store/hooks'
import { Badge } from '../../../components/ui/Badge'
import { formatDateTime } from '../../../lib/formatDate'
import { inDateRange, type DatePreset } from '../../../lib/dateRange'
import { matchesSearchText } from '../../../lib/textSearch'
import { getCustomerDetail } from '../../../services/customer.service'
import { getConversation, getConversations, getMessages, markConversationRead, sendMessage } from '../../../services/chat.service'
import type { Customer } from '../../../types/customer'
import type { ChatConversation, ChatMessage } from '../../../types/chat'
import { orderStatusMeta } from '../../../types/order'

type LoadStatus = 'loading' | 'error' | 'success'
type FilterTab = 'all' | 'unread'
type SortOrder = 'recent' | 'oldest'

// Polling, not a websocket — good enough for a small internal team, and the
// backend has no push transport to hang one off of yet.
const POLL_INTERVAL_MS = 5000

const quickPeriods: { value: DatePreset; label: string }[] = [
  { value: 'all', label: 'ทั้งหมด' },
  { value: 'range', label: 'เลือกช่วงวันที่' },
]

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

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })
}

const ACCEPTED_ATTACHMENT_TYPES = 'image/jpeg,image/png,image/webp,image/gif,application/pdf'
const IMAGE_ONLY_TYPES = 'image/jpeg,image/png,image/webp,image/gif'

// Split (global flag, used only by .split) vs. test (no flag — a stateful
// lastIndex on a shared global regex would otherwise give wrong alternating
// results across calls) need separate regex objects.
const URL_SPLIT_REGEX = /(https?:\/\/[^\s]+)/g
const URL_TEST_REGEX = /^https?:\/\//

// Splits message text around any http(s) URL and turns each one into a real
// clickable link, instead of showing the raw text.
function linkifyContent(content: string) {
  return content.split(URL_SPLIT_REGEX).map((part, index) =>
    URL_TEST_REGEX.test(part) ? (
      <a key={index} href={part} target="_blank" rel="noreferrer" className="break-all underline">
        {part}
      </a>
    ) : (
      <span key={index} translate="no">{part}</span>
    ),
  )
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div>
      <p className="text-xs text-gray-400">{label}</p>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <p className="truncate text-sm font-medium text-gray-800">{typed(value)}</p>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`คัดลอก${label}`}
          className="shrink-0 rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-rose-500"
        >
          {copied ? <FiCheck size={14} className="text-emerald-500" /> : <FiCopy size={14} />}
        </button>
      </div>
    </div>
  )
}

export function ChatPage() {
  const { conversationId } = useParams<{ conversationId?: string }>()
  const navigate = useNavigate()
  const role = useAppSelector((state) => state.auth.user?.role)

  // Left pane: conversation list.
  const [listStatus, setListStatus] = useState<LoadStatus>('loading')
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<FilterTab>('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>('recent')
  const [period, setPeriod] = useState<DatePreset>('all')
  const [rangeFrom, setRangeFrom] = useState('')
  const [rangeTo, setRangeTo] = useState('')

  // Center + right pane: selected conversation.
  const [detailStatus, setDetailStatus] = useState<LoadStatus>('loading')
  const [conversation, setConversation] = useState<ChatConversation | null>(null)
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [sending, setSending] = useState(false)
  const threadEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)

  const refreshList = () => getConversations().then(setConversations).catch(() => {})

  // Each customer keeps their own unsent text and files, so none reach someone else's chat.
  const openIdRef = useRef(conversationId)
  const unsentRef = useRef(new Map<string, { draft: string; files: File[] }>())
  useEffect(() => {
    openIdRef.current = conversationId
    const unsent = conversationId ? unsentRef.current.get(conversationId) : undefined
    setDraft(unsent?.draft ?? '')
    setPendingFiles(unsent?.files ?? [])
    return () => {
      if (conversationId) unsentRef.current.set(conversationId, latestRef.current)
    }
  }, [conversationId])
  const latestRef = useRef({ draft, files: pendingFiles })
  latestRef.current = { draft, files: pendingFiles }

  useEffect(() => {
    const interval = setInterval(() => document.hidden || void refreshList(), POLL_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    let cancelled = false
    getConversations()
      .then((result) => {
        if (!cancelled) {
          setConversations(result)
          setListStatus('success')
        }
      })
      .catch(() => {
        if (!cancelled) setListStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!conversationId) {
      setDetailStatus('success')
      setConversation(null)
      setCustomer(null)
      setMessages([])
      return
    }
    let cancelled = false
    setDetailStatus('loading')
    setConversation(null)
    setCustomer(null)
    setMessages([])

    Promise.all([getConversation(conversationId), getMessages(conversationId)])
      .then(([conversationResult, messagesResult]) => {
        if (cancelled) return
        setConversation(conversationResult)
        setMessages(messagesResult)
        setDetailStatus('success')
        markConversationRead(conversationId)
          .then(refreshList)
          .catch(() => {})
        getCustomerDetail(conversationResult.customerId).then((result) => {
          if (!cancelled) setCustomer(result)
        })
      })
      .catch(() => {
        if (!cancelled) setDetailStatus('error')
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId])

  useEffect(() => {
    if (!conversationId || detailStatus !== 'success') return
    let cancelled = false
    const interval = setInterval(() => {
      if (document.hidden) return
      getMessages(conversationId)
        .then((result) => {
          if (!cancelled) setMessages(result)
        })
        .catch(() => {})
    }, POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [conversationId, detailStatus])

  const lastMessage = messages.at(-1)
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ block: 'end' })
  }, [lastMessage?.id])

  // A message that arrives while its chat is open has been seen.
  useEffect(() => {
    if (!conversationId || detailStatus !== 'success' || lastMessage?.sender !== 'customer') return
    markConversationRead(conversationId)
      .then(refreshList)
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, detailStatus, lastMessage?.id])

  const tabCounts = useMemo(
    () => ({ all: conversations.length, unread: conversations.filter((c) => c.unreadCount > 0).length }),
    [conversations],
  )

  const tabs: { value: FilterTab; label: string }[] = [
    { value: 'all', label: 'ทั้งหมด' },
    { value: 'unread', label: 'ยังไม่ตอบ' },
  ]

  const visibleConversations = useMemo(() => {
    const filtered = conversations
      .filter((c) => tab !== 'unread' || c.unreadCount > 0)
      .filter((c) => matchesSearchText(search, c.customerName, c.customerCode, c.lastMessagePreview))
      .filter((c) => inDateRange(c.lastMessageAt, period, '', new Date(), { from: rangeFrom, to: rangeTo }))
    const sorted = [...filtered].sort((a, b) => new Date(a.lastMessageAt).getTime() - new Date(b.lastMessageAt).getTime())
    if (sortOrder === 'recent') sorted.reverse()
    return sorted
  }, [conversations, search, tab, sortOrder, period, rangeFrom, rangeTo])

  const filtering = period !== 'all' || tab !== 'all' || search.trim() !== ''
  const clearFilters = () => {
    setPeriod('all')
    setTab('all')
    setSearch('')
    setRangeFrom('')
    setRangeTo('')
  }

  const handleSend = async () => {
    const content = draft.trim()
    if ((!content && pendingFiles.length === 0) || !conversationId || sending) return
    setSending(true)
    try {
      const message = await sendMessage(conversationId, content, pendingFiles)
      if (openIdRef.current === conversationId) {
        setMessages((prev) => (prev.some((known) => known.id === message.id) ? prev : [...prev, message]))
        setDraft('')
        setPendingFiles([])
      } else unsentRef.current.delete(conversationId)
      if (fileInputRef.current) fileInputRef.current.value = ''
      if (imageInputRef.current) imageInputRef.current.value = ''
      void refreshList()
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="flex h-[calc(100vh-4rem)] flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)_280px]">
        {/* Left: conversation list */}
        <aside className="flex min-h-0 flex-col border-r border-gray-100 bg-white">
          <div className="flex items-center justify-between px-4 pb-3 pt-4">
            <h1 className="text-lg font-bold text-gray-900">แชทลูกค้า</h1>
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'recent' ? 'oldest' : 'recent'))}
              aria-label="สลับการเรียงลำดับ"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-50 hover:text-gray-600"
            >
              <FiArrowUp size={16} className={sortOrder === 'recent' ? 'rotate-180' : ''} />
            </button>
          </div>

          <div className="px-4 pb-3">
            <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3.5 py-2">
              <FiSearch size={15} className="shrink-0 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ค้นหาลูกค้าหรือข้อความ..."
                className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
              />
            </div>
          </div>

          <div className="px-4 pb-3">
            <div role="group" aria-label="กรองตามช่วงเวลาที่แชทล่าสุด" className="flex flex-wrap gap-1.5">
              {quickPeriods.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={period === option.value}
                  onClick={() => setPeriod(option.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    period === option.value ? 'border-rose-500 bg-rose-500 text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-rose-300 hover:text-rose-500'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {period === 'range' && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="text-xs text-gray-500">
                  ตั้งแต่
                  <input type="date" value={rangeFrom} max={rangeTo || undefined} onChange={(event) => setRangeFrom(event.target.value)} className="mt-0.5 w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-sm text-gray-700 outline-none focus:border-rose-400" />
                </label>
                <label className="text-xs text-gray-500">
                  ถึง
                  <input type="date" value={rangeTo} min={rangeFrom || undefined} onChange={(event) => setRangeTo(event.target.value)} className="mt-0.5 w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-sm text-gray-700 outline-none focus:border-rose-400" />
                </label>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between text-xs text-gray-400">
              <span>
                แสดง {visibleConversations.length} จาก {conversations.length} แชท
              </span>
              {filtering && (
                <button type="button" onClick={clearFilters} className="font-medium text-rose-500 hover:underline">
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          </div>

          <div className="flex gap-5 border-b border-gray-100 px-4">
            {tabs.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setTab(option.value)}
                className={`flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-medium transition ${
                  tab === option.value ? 'border-rose-500 text-rose-500' : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {option.label}
                <span className={tab === option.value ? 'text-rose-500' : 'text-gray-400'}>{tabCounts[option.value]}</span>
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {listStatus === 'loading' ? (
              <div className="py-12 text-center text-sm text-gray-400">กำลังโหลด...</div>
            ) : listStatus === 'error' ? (
              <div className="py-12 text-center text-sm text-rose-500">โหลดข้อมูลไม่สำเร็จ</div>
            ) : visibleConversations.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-16 text-center text-sm text-gray-400">
                <FiMessageCircle size={28} className="text-gray-300" />
                {tab === 'all' && period === 'all' && !search ? 'ยังไม่มีการสนทนากับลูกค้า' : 'ไม่มีแชทที่ตรงกับตัวกรอง'}
              </div>
            ) : (
              <ul className="divide-y divide-gray-50">
                {visibleConversations.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={`/manage/chats/${item.id}`}
                      className={`flex items-start gap-3 px-4 py-3.5 transition ${
                        item.id === conversationId ? 'bg-rose-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <Avatar initials={getInitials(item.customerName)} size={44} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-sm ${
                              item.unreadCount > 0 ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'
                            }`}
                          >
                            {typed(item.customerName)}
                          </p>
                          <span className="shrink-0 text-[11px] text-gray-400">{formatDateTime(item.lastMessageAt)}</span>
                        </div>
                        <p className={`truncate text-xs ${item.unreadCount > 0 ? 'text-gray-700' : 'text-gray-400'}`}>
                          {typed(item.lastMessagePreview) || 'ยังไม่มีข้อความ'}
                        </p>
                      </div>
                      {item.unreadCount > 0 && (
                        <span className="mt-0.5 flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-semibold text-white">
                          {item.unreadCount > 99 ? '99+' : item.unreadCount}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Center: selected conversation thread */}
        <section className="flex min-h-0 flex-col border-r border-gray-100 bg-gray-50/40">
          {!conversationId || !conversation ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-sm text-gray-400">
              <FiMessageCircle size={32} className="text-gray-300" />
              {!conversationId ? 'เลือกแชทจากรายการด้านซ้ายเพื่อเริ่มสนทนา' : detailStatus === 'loading' ? 'กำลังโหลด...' : 'ไม่พบแชทนี้ หรือโหลดไม่สำเร็จ ลองเลือกจากรายการด้านซ้าย'}
            </div>
          ) : (
            <>
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 bg-white px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar initials={getInitials(conversation.customerName)} size={40} />
                  <p className="truncate text-sm font-semibold text-gray-900">{typed(conversation.customerName)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/manage/chats')}
                    className="flex items-center gap-1.5 rounded-full border border-gray-200 px-3.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
                  >
                    <FiCheck size={14} />
                    ปิดแชท
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-5">
                {detailStatus === 'loading' ? (
                  <p className="py-12 text-center text-sm text-gray-400">กำลังโหลด...</p>
                ) : messages.length === 0 ? (
                  <p className="py-12 text-center text-sm text-gray-400">ยังไม่มีข้อความในแชทนี้</p>
                ) : (
                  messages.map((message, index) => {
                    const showDay = index === 0 || formatDay(messages[index - 1].createdAt) !== formatDay(message.createdAt)
                    return (
                      <div key={message.id}>
                        {showDay && (
                          <p className="my-3 text-center text-xs font-medium text-gray-400">{formatDay(message.createdAt)}</p>
                        )}
                        <div className={`flex flex-col ${message.sender === 'admin' ? 'items-end' : 'items-start'} py-1`}>
                          {message.sender === 'admin' && message.senderAdminName && (
                            <span className="mb-0.5 px-1 text-[10px] font-medium text-gray-400">{typed(message.senderAdminName)}</span>
                          )}
                          <div
                            className={`max-w-[70%] rounded-2xl px-4 py-2.5 text-sm ${
                              message.sender === 'admin'
                                ? 'rounded-tr-md bg-rose-500 text-white'
                                : 'rounded-tl-md bg-white text-gray-800 shadow-sm'
                            }`}
                          >
                            {message.content && (
                              <p className="whitespace-pre-wrap break-words">{linkifyContent(message.content)}</p>
                            )}
                            {message.spec && message.spec.length > 0 && (
                              <div
                                className={`overflow-hidden rounded-lg border text-xs ${
                                  message.sender === 'admin' ? 'border-white/30' : 'border-gray-200'
                                } ${message.content ? 'mt-2' : ''}`}
                              >
                                <p
                                  className={`px-3 py-1.5 font-medium ${
                                    message.sender === 'admin' ? 'bg-white/10' : 'bg-gray-50 text-gray-600'
                                  }`}
                                >
                                  ลูกค้าแชร์สเปคคอม
                                </p>
                                <div className="divide-y divide-black/5">
                                  {message.spec.map((item, specIndex) => (
                                    <div key={`${item.field}-${specIndex}`} className="flex items-start justify-between gap-3 px-3 py-1.5">
                                      <span className="opacity-70">{item.label}</span>
                                      <span className="text-right font-medium">
                                        {typed(item.value)}
                                        {item.sku && <span className="ml-1 opacity-60">({item.sku})</span>}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            {message.attachments.length > 0 && (
                              <div className={`space-y-1.5 ${message.content || message.spec ? 'mt-2' : ''}`}>
                                {message.attachments.map((attachment) =>
                                  attachment.contentType.startsWith('image/') ? (
                                    <a key={attachment.id} href={attachment.url} target="_blank" rel="noreferrer" className="block">
                                      <img
                                        src={attachment.url}
                                        alt={typed(attachment.fileName)}
                                        className="max-h-48 rounded-lg border border-black/5 object-cover"
                                      />
                                    </a>
                                  ) : (
                                    <a
                                      key={attachment.id}
                                      href={attachment.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                                        message.sender === 'admin'
                                          ? 'border-white/30 text-white hover:bg-white/10'
                                          : 'border-gray-200 text-gray-600 hover:border-rose-200 hover:text-rose-500'
                                      }`}
                                    >
                                      <FiFile size={14} className="shrink-0" />
                                      <span className="truncate">{typed(attachment.fileName)}</span>
                                      <span className="shrink-0 opacity-70">({formatFileSize(attachment.fileSizeBytes)})</span>
                                    </a>
                                  ),
                                )}
                              </div>
                            )}
                            <p
                              className={`mt-1 flex items-center gap-1 text-[10px] ${
                                message.sender === 'admin' ? 'justify-end text-rose-100' : 'text-gray-400'
                              }`}
                            >
                              {formatDateTime(message.createdAt)}
                              {message.sender === 'admin' && <FiCheck size={11} />}
                            </p>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={threadEndRef} />
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  void handleSend()
                }}
                className="shrink-0 border-t border-gray-100 bg-white p-4"
              >
                {pendingFiles.length > 0 && (
                  <ul className="mb-2 space-y-1">
                    {pendingFiles.map((file, index) => (
                      <li
                        key={`${file.name}-${index}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-1.5 text-xs text-gray-600"
                      >
                        <span className="truncate">
                          {typed(file.name)} <span className="text-gray-400">({formatFileSize(file.size)})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== index))}
                          className="shrink-0 text-gray-400 hover:text-rose-500"
                          aria-label="เอาไฟล์นี้ออก"
                        >
                          <FiX size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex items-center gap-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={ACCEPTED_ATTACHMENT_TYPES}
                    onChange={(event) => setPendingFiles((prev) => [...prev, ...Array.from(event.target.files ?? [])])}
                    className="hidden"
                    id="chat-attachment-input"
                  />
                  <label
                    htmlFor="chat-attachment-input"
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-gray-400 hover:bg-gray-50 hover:text-rose-500"
                    aria-label="แนบไฟล์"
                  >
                    <FiPaperclip size={18} />
                  </label>
                  <input
                    ref={imageInputRef}
                    type="file"
                    multiple
                    accept={IMAGE_ONLY_TYPES}
                    onChange={(event) => setPendingFiles((prev) => [...prev, ...Array.from(event.target.files ?? [])])}
                    className="hidden"
                    id="chat-image-input"
                  />
                  <label
                    htmlFor="chat-image-input"
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-gray-400 hover:bg-gray-50 hover:text-rose-500"
                    aria-label="แนบรูปภาพ"
                  >
                    <FiImage size={18} />
                  </label>
                  <input
                    type="text"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="พิมพ์ข้อความตอบลูกค้า..."
                    className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
                  />
                  <button
                    type="submit"
                    aria-label="ส่งข้อความ"
                    disabled={(!draft.trim() && pendingFiles.length === 0) || sending}
                    className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-rose-500 px-4 text-sm font-medium text-white hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FiSend size={15} />
                    ส่ง
                  </button>
                </div>
              </form>
            </>
          )}
        </section>

        {/* Right: customer info */}
        <aside className="hidden min-h-0 flex-col overflow-y-auto bg-white p-5 lg:flex">
          {!conversation ? null : (
            <>
              <h2 className="mb-4 text-sm font-semibold text-gray-800">ข้อมูลลูกค้า</h2>
              <div className="flex flex-col items-center gap-2 text-center">
                <Avatar initials={getInitials(conversation.customerName)} size={64} className="text-lg" />
                <p className="text-base font-semibold text-gray-900">{typed(conversation.customerName)}</p>
              </div>

              <div className="mt-5 space-y-4 border-t border-gray-100 pt-4">
                <CopyRow label="รหัสลูกค้า" value={conversation.customerCode} />
                {customer && <CopyRow label="อีเมล" value={customer.email} />}
              </div>

              <div className="mt-5 border-t border-gray-100 pt-4">
                <p className="mb-3 text-sm font-semibold text-gray-800">
                  ประวัติคำสั่งซื้อ <span className="font-normal text-gray-400">(ล่าสุด 5 รายการ)</span>
                </p>
                {!customer || customer.recentOrders.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-6 text-center">
                    <FiPackage size={32} className="text-gray-200" />
                    <p className="text-xs text-gray-400">ยังไม่มีคำสั่งซื้อ</p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {customer.recentOrders.map((order) => (
                      <li key={order.id} className="rounded-xl border border-gray-100 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          {canAccess(role, '/manage/orders') ? (
                            <Link to={`/manage/orders/${order.id}/edit`} className="truncate font-medium text-rose-500 hover:underline">
                              {order.orderCode}
                            </Link>
                          ) : (
                            <span className="truncate font-medium text-gray-700">{order.orderCode}</span>
                          )}
                          <Badge variant={orderStatusMeta[order.status].variant}>{orderStatusMeta[order.status].label}</Badge>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-gray-400">
                          <span>{formatDateTime(order.orderedAt)}</span>
                          <span className="font-semibold text-gray-700">฿{order.totalAmount.toLocaleString()}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </main>
  )
}
