import { t } from '../../i18n'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Node, mergeAttributes } from '@tiptap/core'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'
import type { IconType } from 'react-icons'
import {
  FiAlertTriangle,
  FiBold,
  FiCode,
  FiCornerUpLeft,
  FiCornerUpRight,
  FiItalic,
  FiLink,
  FiList,
  FiMinus,
  FiThumbsUp,
  FiTrash2,
} from 'react-icons/fi'
import { BsListOl, BsTable, BsTypeH2, BsTypeH3, BsParagraph } from 'react-icons/bs'

/**
 * Word-style editor for article bodies, so staff who don't know HTML can write them.
 *
 * It still reads and writes the same HTML the shop's article page renders (Article.content), so existing
 * articles open as-is and nothing on the storefront or backend changes:
 * - tables are saved wrapped in <div class="table-wrap"> (the storefront's scrollable table frame);
 * - <div class="tip"> / <div class="warn"> are kept as "กล่องเคล็ดลับ" / "กล่องข้อควรระวัง" blocks.
 * A "โค้ด HTML" switch is there for anyone who does want to edit the raw HTML.
 */

/** Tip (green) / warning (amber) box — `<div class="tip">` / `<div class="warn">` on the storefront. */
const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'inline*',
  defining: true,
  addAttributes() {
    return {
      variant: {
        default: 'tip',
        parseHTML: (element) => (element.classList.contains('warn') ? 'warn' : 'tip'),
        renderHTML: () => ({}),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'div.tip' }, { tag: 'div.warn' }]
  },
  renderHTML({ node, HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { class: node.attrs.variant }), 0]
  },
})

/** Editor HTML → stored HTML: wrap tables for the storefront, and save an empty editor as ''. */
function toStoredHtml(html: string) {
  if (html === '<p></p>') return ''
  return html.replace(/<table/g, '<div class="table-wrap"><table').replace(/<\/table>/g, '</table></div>')
}

/** Stored HTML → editor HTML: drop the table wrapper (the editor adds its own). */
function fromStoredHtml(html: string) {
  return html.replace(/<div class="table-wrap">\s*(<table[\s\S]*?<\/table>)\s*<\/div>/g, '$1')
}

// Same look as the storefront article page, so what staff see is what customers will see.
const contentClass = [
  'min-h-[420px] px-5 py-4 text-sm text-gray-600 outline-none',
  '[&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:border-l-4 [&_h2]:border-rose-500 [&_h2]:pl-3 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-gray-900',
  '[&_h3]:mb-1.5 [&_h3]:mt-4 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-gray-900',
  '[&_p]:mb-3 [&_p]:leading-relaxed',
  '[&_strong]:font-semibold [&_strong]:text-gray-900',
  '[&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5',
  '[&_li]:mb-1 [&_li]:marker:text-rose-500 [&_li_p]:mb-0',
  '[&_a]:font-medium [&_a]:text-rose-500 [&_a]:underline',
  '[&_.tableWrapper]:my-4 [&_.tableWrapper]:overflow-x-auto',
  '[&_table]:w-full [&_table]:border-collapse [&_table]:overflow-hidden [&_table]:rounded-lg',
  '[&_th]:border [&_th]:border-gray-200 [&_th]:bg-gray-50 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-gray-900',
  '[&_td]:border [&_td]:border-gray-200 [&_td]:px-3 [&_td]:py-2 [&_td]:align-top',
  '[&_td_p]:mb-0 [&_th_p]:mb-0 [&_.selectedCell]:bg-rose-50',
  '[&_.tip]:my-4 [&_.tip]:rounded-xl [&_.tip]:border [&_.tip]:border-emerald-200 [&_.tip]:bg-emerald-50 [&_.tip]:px-4 [&_.tip]:py-3 [&_.tip]:text-emerald-800',
  '[&_.warn]:my-4 [&_.warn]:rounded-xl [&_.warn]:border [&_.warn]:border-amber-200 [&_.warn]:bg-amber-50 [&_.warn]:px-4 [&_.warn]:py-3 [&_.warn]:text-amber-800',
  // Placeholder text on the empty first paragraph.
  '[&_p.is-editor-empty:first-child]:before:pointer-events-none [&_p.is-editor-empty:first-child]:before:float-left [&_p.is-editor-empty:first-child]:before:h-0 [&_p.is-editor-empty:first-child]:before:text-gray-400 [&_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]',
].join(' ')

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
}

export function RichTextEditor({ value, onChange, placeholder = 'เริ่มเขียนเนื้อหาบทความที่นี่…' }: RichTextEditorProps) {
  const [htmlMode, setHtmlMode] = useState(false)
  // The last HTML this editor reported, so a `value` that came from our own typing isn't pushed back in.
  const lastEmitted = useRef(value)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      TableKit.configure({ table: { resizable: false } }),
      Callout,
      Placeholder.configure({ placeholder: t(placeholder) }),
    ],
    content: fromStoredHtml(value),
    shouldRerenderOnTransaction: true, // keeps the toolbar's active states in step with the cursor
    editorProps: { attributes: { class: contentClass, 'aria-label': 'เนื้อหาบทความ' } },
    onUpdate: ({ editor: current }) => {
      const html = toStoredHtml(current.getHTML())
      lastEmitted.current = html
      onChange(html)
    },
  })

  // The edit page loads the article after the editor exists — load that (or any outside change) into it.
  useEffect(() => {
    if (!editor || value === lastEmitted.current) return
    lastEmitted.current = value
    editor.commands.setContent(fromStoredHtml(value), { emitUpdate: false })
  }, [editor, value])

  if (!editor) return null

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white focus-within:border-rose-300 focus-within:ring-2 focus-within:ring-rose-100">
      <Toolbar editor={editor} htmlMode={htmlMode} onToggleHtml={() => setHtmlMode((on) => !on)} />
      {htmlMode ? (
        <textarea
          aria-label="โค้ด HTML ของเนื้อหาบทความ"
          value={value}
          onChange={(e) => {
            onChange(e.target.value)
          }}
          className="block min-h-[420px] w-full resize-y bg-gray-50 px-4 py-3 font-mono text-xs leading-relaxed text-gray-800 outline-none"
        />
      ) : (
        <EditorContent editor={editor} />
      )}
    </div>
  )
}

function Toolbar({ editor, htmlMode, onToggleHtml }: { editor: Editor; htmlMode: boolean; onToggleHtml: () => void }) {
  const chain = () => editor.chain().focus()
  const inTable = editor.isActive('table')

  const setLink = () => {
    const current = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('ใส่ลิงก์ (เว้นว่างเพื่อเอาลิงก์ออก)', current ?? 'https://')
    if (url === null) return
    if (url.trim() === '' || url.trim() === 'https://') chain().extendMarkRange('link').unsetLink().run()
    else chain().extendMarkRange('link').setLink({ href: url.trim() }).run()
  }

  const toggleCallout = (variant: 'tip' | 'warn') => {
    if (editor.isActive('callout', { variant })) chain().setParagraph().run()
    else chain().setNode('callout', { variant }).run()
  }

  return (
    <div className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50/95 backdrop-blur">
      <div className="flex flex-wrap items-center gap-1 px-2 py-1.5">
        <Group disabled={htmlMode}>
          <ToolButton icon={BsParagraph} label="ข้อความปกติ" active={editor.isActive('paragraph')} onClick={() => chain().setParagraph().run()} />
          <ToolButton icon={BsTypeH2} label="หัวข้อใหญ่" active={editor.isActive('heading', { level: 2 })} onClick={() => chain().toggleHeading({ level: 2 }).run()} />
          <ToolButton icon={BsTypeH3} label="หัวข้อย่อย" active={editor.isActive('heading', { level: 3 })} onClick={() => chain().toggleHeading({ level: 3 }).run()} />
        </Group>
        <Group disabled={htmlMode}>
          <ToolButton icon={FiBold} label="ตัวหนา" active={editor.isActive('bold')} onClick={() => chain().toggleBold().run()} />
          <ToolButton icon={FiItalic} label="ตัวเอียง" active={editor.isActive('italic')} onClick={() => chain().toggleItalic().run()} />
          <ToolButton icon={FiLink} label="ใส่ลิงก์" active={editor.isActive('link')} onClick={setLink} />
        </Group>
        <Group disabled={htmlMode}>
          <ToolButton icon={FiList} label="รายการแบบจุด" active={editor.isActive('bulletList')} onClick={() => chain().toggleBulletList().run()} />
          <ToolButton icon={BsListOl} label="รายการแบบตัวเลข" active={editor.isActive('orderedList')} onClick={() => chain().toggleOrderedList().run()} />
          <ToolButton icon={FiMinus} label="เส้นคั่น" onClick={() => chain().setHorizontalRule().run()} />
        </Group>
        <Group disabled={htmlMode}>
          <ToolButton
            icon={BsTable}
            label="แทรกตาราง"
            text="ตาราง"
            onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          />
          <ToolButton icon={FiThumbsUp} label="กล่องเคล็ดลับ (สีเขียว)" text="เคล็ดลับ" active={editor.isActive('callout', { variant: 'tip' })} onClick={() => toggleCallout('tip')} />
          <ToolButton icon={FiAlertTriangle} label="กล่องข้อควรระวัง (สีเหลือง)" text="ข้อควรระวัง" active={editor.isActive('callout', { variant: 'warn' })} onClick={() => toggleCallout('warn')} />
        </Group>
        <Group disabled={htmlMode}>
          <ToolButton icon={FiCornerUpLeft} label="ย้อนกลับ" disabled={!editor.can().undo()} onClick={() => chain().undo().run()} />
          <ToolButton icon={FiCornerUpRight} label="ทำซ้ำ" disabled={!editor.can().redo()} onClick={() => chain().redo().run()} />
        </Group>
        <div className="ml-auto">
          <ToolButton icon={FiCode} label={htmlMode ? 'กลับไปหน้าแก้ไขปกติ' : 'แก้ไขเป็นโค้ด HTML (สำหรับผู้ที่เขียนโค้ดเป็น)'} text={htmlMode ? 'กลับไปแก้ไขปกติ' : 'โค้ด HTML'} active={htmlMode} onClick={onToggleHtml} />
        </div>
      </div>

      {/* Table tools — only while the cursor is inside a table. */}
      {inTable && !htmlMode && (
        <div className="flex flex-wrap items-center gap-1 border-t border-gray-200 bg-white px-2 py-1.5 text-xs">
          <span className="px-1.5 font-semibold text-gray-500">ตาราง:</span>
          <TextButton onClick={() => chain().addRowAfter().run()}>+ เพิ่มแถว</TextButton>
          <TextButton onClick={() => chain().deleteRow().run()}>− ลบแถว</TextButton>
          <TextButton onClick={() => chain().addColumnAfter().run()}>+ เพิ่มคอลัมน์</TextButton>
          <TextButton onClick={() => chain().deleteColumn().run()}>− ลบคอลัมน์</TextButton>
          <TextButton onClick={() => chain().toggleHeaderRow().run()}>สลับแถวหัวตาราง</TextButton>
          <TextButton danger onClick={() => chain().deleteTable().run()}>
            <FiTrash2 size={12} aria-hidden="true" /> ลบตาราง
          </TextButton>
        </div>
      )}
    </div>
  )
}

function Group({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
  return (
    <div className={`flex items-center gap-0.5 border-r border-gray-200 pr-1 last:border-r-0 ${disabled ? 'pointer-events-none opacity-40' : ''}`}>
      {children}
    </div>
  )
}

function ToolButton({
  icon: Icon,
  label,
  text,
  active = false,
  disabled = false,
  onClick,
}: {
  icon: IconType
  label: string
  text?: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the editor's selection when clicking the toolbar
      onClick={onClick}
      className={`flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        active ? 'bg-rose-100 text-rose-600' : 'text-gray-600 hover:bg-gray-200/70 hover:text-gray-900'
      }`}
    >
      <Icon size={16} aria-hidden="true" />
      {text && <span className="text-xs font-medium">{text}</span>}
    </button>
  )
}

function TextButton({ children, danger = false, onClick }: { children: ReactNode; danger?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
        danger ? 'text-rose-500 hover:bg-rose-50' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      }`}
    >
      {children}
    </button>
  )
}
