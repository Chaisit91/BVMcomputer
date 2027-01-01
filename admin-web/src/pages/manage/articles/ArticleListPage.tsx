import { locale, typed } from '../../../i18n'
import { useEffect, useMemo, useState } from 'react'
import { useConfirm } from '../../../hooks/useConfirmDialog'
import { useScheduleDelete } from '../../../hooks/usePendingDelete'
import { FiEdit2, FiFileText, FiPlus, FiTrash2 } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { Badge } from '../../../components/ui/Badge'
import { StatChip } from '../../../components/ui/SummaryCard'
import { deleteArticle, getArticles } from '../../../services/article.service'
import type { Article, ArticleStatus } from '../../../types/article'

type LoadStatus = 'loading' | 'error' | 'success'
type StatusFilter = 'all' | ArticleStatus

const statusTabs: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'ทั้งหมด' },
  { value: 'published', label: 'เผยแพร่แล้ว' },
  { value: 'draft', label: 'แบบร่าง' },
]

function formatDisplayDate(iso: string | null) {
  if (!iso) return '-'
  return new Date(iso).toLocaleDateString(locale(), { year: 'numeric', month: '2-digit', day: '2-digit' })
}

export function ArticleListPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [articles, setArticles] = useState<Article[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  useEffect(() => {
    let cancelled = false

    getArticles()
      .then((result) => {
        if (!cancelled) {
          setArticles(result)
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

  const summary = useMemo(
    () => ({
      totalCount: articles.length,
      publishedCount: articles.filter((a) => a.status === 'published').length,
      draftCount: articles.filter((a) => a.status === 'draft').length,
      totalViews: articles.reduce((sum, a) => sum + a.views, 0),
    }),
    [articles],
  )

  const confirm = useConfirm()
  const scheduleDelete = useScheduleDelete()

  const handleDelete = async (article: Article) => {
    if (!(await confirm(`ยืนยันการลบบทความ "${typed(article.title)}"?`))) return
    setArticles((prev) => prev.filter((item) => item.id !== article.id))
    scheduleDelete(`ลบบทความ "${typed(article.title)}" สำเร็จ`, () => deleteArticle(article.id), () => {
      setArticles((prev) => [...prev, article])
    })
  }

  const visibleArticles = useMemo(() => {
    const query = search.trim().toLowerCase()
    return articles.filter((article) => {
      const matchesSearch = query === '' || article.title.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'all' || article.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [articles, search, statusFilter])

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

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">จัดการบทความ</h1>
          <p className="text-sm text-gray-400">เขียนและเผยแพร่บทความ ข่าวสาร และเทคนิคที่แสดงบนหน้าเว็บร้าน</p>
        </div>
        <Link to="/manage/articles/new" className="btn-primary">
          <FiPlus size={16} />
          เพิ่มบทความใหม่
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-6 border-b border-gray-100">
        {statusTabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`border-b-2 pb-3 text-sm font-medium ${
              statusFilter === tab.value ? 'border-rose-500 text-rose-500' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatChip dotColor="bg-gray-400" label="บทความทั้งหมด" value={String(summary.totalCount)} />
        <StatChip dotColor="bg-emerald-500" label="เผยแพร่แล้ว" value={String(summary.publishedCount)} />
        <StatChip dotColor="bg-amber-500" label="แบบร่าง" value={String(summary.draftCount)} />
        <StatChip dotColor="bg-rose-500" label="ยอดเข้าชมรวม" value={summary.totalViews.toLocaleString()} />
      </div>

      <div className="card p-5">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ค้นหาชื่อบทความ..."
            className="min-w-[260px] flex-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
          />
        </div>

        {visibleArticles.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">ไม่พบบทความที่ค้นหา</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="whitespace-nowrap text-xs text-gray-400">
                  <th className="pb-3 pr-4 font-medium">ภาพตัวอย่าง</th>
                  <th className="pb-3 pr-4 font-medium">ชื่อบทความ</th>
                  <th className="pb-3 pr-4 font-medium">ยอดเข้าชม</th>
                  <th className="pb-3 pr-4 font-medium">วันที่เผยแพร่</th>
                  <th className="pb-3 pr-4 font-medium">สถานะ</th>
                  <th className="pb-3 pr-4 font-medium">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {visibleArticles.map((article) => (
                  <tr key={article.id} className="hover:bg-gray-50/80">
                    <td className="py-3 pr-4">
                      {article.coverImageUrl ? (
                        <img src={article.coverImageUrl} alt={typed(article.title)} className="h-10 w-16 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-10 w-16 items-center justify-center rounded-lg bg-gray-100 text-gray-300">
                          <FiFileText size={18} />
                        </div>
                      )}
                    </td>
                    <td className="max-w-xs whitespace-normal py-3 pr-4">
                      <Link
                        to={`/manage/articles/${article.id}/edit`}
                        className="block break-words font-medium text-gray-800 hover:text-rose-500"
                      >
                        {typed(article.title)}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-gray-600">{article.views.toLocaleString()}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-gray-600">{formatDisplayDate(article.publishedAt)}</td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <Badge variant={article.status === 'published' ? 'success' : 'neutral'}>
                        {article.status === 'published' ? 'เผยแพร่แล้ว' : 'แบบร่าง'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/manage/articles/${article.id}/edit`}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                          aria-label="แก้ไข"
                        >
                          <FiEdit2 size={16} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(article)}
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

        <p className="mt-4 text-xs text-gray-400">
          แสดง 1-{visibleArticles.length} จาก {articles.length} รายการ
        </p>
      </div>
    </main>
  )
}
