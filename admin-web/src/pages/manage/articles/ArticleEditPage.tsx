import { useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import axios from 'axios'
import { Controller, useForm } from 'react-hook-form'
import { FiFileText, FiImage, FiTrash2, FiUpload } from 'react-icons/fi'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { RichTextEditor } from '../../../components/ui/RichTextEditor'
import { articleFormSchema, type ArticleFormValues } from '../../../schemas/article.schema'
import {
  deleteArticleImage,
  getArticleDetail,
  saveArticle,
  uploadArticleImage,
} from '../../../services/article.service'
import type { Article } from '../../../types/article'
import { typed } from '../../../i18n'

type LoadStatus = 'loading' | 'error' | 'not_found' | 'success'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100'

export function ArticleEditPage() {
  const { articleId = '' } = useParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [detail, setDetail] = useState<Article | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ArticleFormValues>({
    resolver: zodResolver(articleFormSchema),
  })

  useEffect(() => {
    let cancelled = false

    getArticleDetail(articleId)
      .then((result) => {
        if (cancelled) return
        if (!result) {
          setStatus('not_found')
          return
        }
        setDetail(result)
        reset({ title: result.title, excerpt: result.excerpt, content: result.content, status: result.status })
        setStatus('success')
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [articleId, reset])

  const onSubmit = handleSubmit(async (values) => {
    try {
      await saveArticle(articleId, values)
      navigate('/manage/articles')
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setError('root', { message: message ?? 'บันทึกไม่สำเร็จ กรุณาลองใหม่' })
    }
  })

  const handleImageSelected = async (file: File | null) => {
    if (!file) return
    setUploading(true)
    try {
      await uploadArticleImage(articleId, file)
      setDetail(await getArticleDetail(articleId))
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleImageDelete = async () => {
    await deleteArticleImage(articleId)
    setDetail(await getArticleDetail(articleId))
  }

  if (status === 'loading') {
    return <div className="flex min-h-screen items-center justify-center text-sm text-gray-400">กำลังโหลดข้อมูล...</div>
  }

  if (status === 'not_found') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-sm text-gray-400">
        <p>ไม่พบบทความที่ต้องการ</p>
        <Link to="/manage/articles" className="text-rose-500 hover:underline">
          กลับไปหน้ารายการ
        </Link>
      </div>
    )
  }

  if (status === 'error' || !detail) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-rose-500">
        โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่
      </div>
    )
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">แก้ไขบทความ</h1>
        <p className="text-sm text-gray-400">แก้ไขเนื้อหาบทความ "{typed(detail.title)}"</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <div className="card grid grid-cols-1 gap-8 p-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                ชื่อบทความ <span className="text-rose-500">*</span>
              </label>
              <input type="text" className={inputClass} {...register('title')} />
              {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                คำโปรยย่อ (Excerpt) <span className="text-rose-500">*</span>
              </label>
              <textarea rows={3} className={inputClass} {...register('excerpt')} />
              {errors.excerpt && <p className="mt-1 text-xs text-red-500">{errors.excerpt.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">สถานะ</label>
              <select className={inputClass} {...register('status')}>
                <option value="draft">แบบร่าง (ยังไม่แสดงบนเว็บ)</option>
                <option value="published">เผยแพร่</option>
              </select>
            </div>

            <p className="text-xs text-gray-400">ยอดเข้าชม: {detail.views.toLocaleString()} ครั้ง</p>
          </div>

          <div className="lg:border-l lg:border-gray-100 lg:pl-8">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
              <FiImage className="text-rose-500" />
              ภาพหน้าปก (Cover Image)
            </h2>
            {detail.coverImageUrl ? (
              <img src={detail.coverImageUrl} alt={typed(detail.title)} className="h-56 w-full rounded-2xl object-cover" />
            ) : (
              <div className="flex h-56 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50 text-xs text-gray-400">
                <FiFileText size={28} />
                ยังไม่ได้เลือกรูปภาพ
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => handleImageSelected(event.target.files?.[0] ?? null)}
            />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-default disabled:opacity-60"
              >
                <FiUpload size={14} />
                {uploading ? 'กำลังอัปโหลด...' : 'เปลี่ยนรูปภาพ'}
              </button>
              <button
                type="button"
                disabled={!detail.coverImageUrl}
                onClick={handleImageDelete}
                className="btn-danger-outline disabled:cursor-default disabled:opacity-60"
              >
                <FiTrash2 size={14} />
                ลบรูปภาพ
              </button>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="mb-4 text-sm font-semibold text-gray-800">เนื้อหาบทความ (Content)</h2>
          <Controller
            name="content"
            control={control}
            render={({ field }) => <RichTextEditor value={field.value ?? ''} onChange={field.onChange} />}
          />
          <p className="mt-2 text-xs text-gray-400">
            ใช้ปุ่มด้านบนจัดหัวข้อ ตัวหนา รายการ ตาราง และกล่องเคล็ดลับได้เลยโดยไม่ต้องเขียนโค้ด — หน้าตาที่เห็นคือหน้าตาในหน้าบทความจริง
          </p>
        </div>

        {errors.root && <p className="text-sm text-rose-500">{errors.root.message}</p>}

        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => navigate('/manage/articles')} className="btn-secondary">
            ยกเลิก
          </button>
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}
          </button>
        </div>
      </form>
    </main>
  )
}
