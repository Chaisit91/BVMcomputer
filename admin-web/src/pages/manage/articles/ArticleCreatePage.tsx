import { useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import axios from 'axios'
import { Controller, useForm } from 'react-hook-form'
import { FiFileText, FiImage, FiUpload } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { RichTextEditor } from '../../../components/ui/RichTextEditor'
import { articleFormSchema, type ArticleFormValues } from '../../../schemas/article.schema'
import { createArticle, uploadArticleImage } from '../../../services/article.service'
import { typed } from '../../../i18n'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100'

export function ArticleCreatePage() {
  const navigate = useNavigate()
  const [stagedImage, setStagedImage] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ArticleFormValues>({
    resolver: zodResolver(articleFormSchema),
    defaultValues: { title: '', excerpt: '', content: '', status: 'draft' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const created = await createArticle(values)
      if (stagedImage) await uploadArticleImage(created.id, stagedImage)
      navigate('/manage/articles')
    } catch (err) {
      const message = axios.isAxiosError(err) ? (err.response?.data as { message?: string })?.message : undefined
      setError('root', { message: message ?? 'เพิ่มบทความไม่สำเร็จ กรุณาลองใหม่' })
    }
  })

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">เพิ่มบทความใหม่</h1>
        <p className="text-sm text-gray-400">เขียนบทความใหม่สำหรับแสดงในหน้า "บทความ" ของเว็บร้าน</p>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <div className="card grid grid-cols-1 gap-8 p-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                ชื่อบทความ <span className="text-rose-500">*</span>
              </label>
              <input type="text" placeholder="เช่น เปลี่ยนซิลิโคน CPU เองง่าย ๆ ครบทุกขั้นตอน" className={inputClass} {...register('title')} />
              {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                คำโปรยย่อ (Excerpt) <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                placeholder="สรุปสั้น ๆ ว่าบทความนี้เกี่ยวกับอะไร แสดงใต้ชื่อบทความในหน้ารายการ"
                className={inputClass}
                {...register('excerpt')}
              />
              {errors.excerpt && <p className="mt-1 text-xs text-red-500">{errors.excerpt.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">สถานะ</label>
              <select className={inputClass} {...register('status')}>
                <option value="draft">แบบร่าง (ยังไม่แสดงบนเว็บ)</option>
                <option value="published">เผยแพร่ทันที</option>
              </select>
            </div>
          </div>

          <div className="lg:border-l lg:border-gray-100 lg:pl-8">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-800">
              <FiImage className="text-rose-500" />
              ภาพหน้าปก (Cover Image)
            </h2>
            {stagedImage ? (
              <img src={URL.createObjectURL(stagedImage)} alt={typed(stagedImage.name)} className="h-56 w-full rounded-2xl object-cover" />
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
              onChange={(event) => setStagedImage(event.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-50 py-2 text-sm font-medium text-rose-500 hover:bg-rose-100"
            >
              <FiUpload size={14} />
              {stagedImage ? 'เปลี่ยนรูปภาพ' : 'อัปโหลดรูปภาพ'}
            </button>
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
            {isSubmitting ? 'กำลังบันทึก...' : 'เพิ่มบทความใหม่'}
          </button>
        </div>
      </form>
    </main>
  )
}
