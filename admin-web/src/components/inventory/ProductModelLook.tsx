import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { FiLoader, FiRefreshCw, FiTrash2, FiZap } from 'react-icons/fi'
import { useConfirm } from '../../hooks/useConfirmDialog'
import {
  clearModelLook,
  generateModelLook,
  getModelLook,
  type ModelLookState,
} from '../../services/productModelLook.service'

// "สีโมเดล 3D จากรูปสินค้า": AI reads the product photo and recolours the product's 3D
// model (its own, or the category's stand-in) to match — what customers see in the
// PC builder's 3D view. Backend-web modules/model-look.

const errorText = (error: unknown) =>
  (isAxiosError(error) && (error.response?.data as { message?: string } | undefined)?.message) ||
  (isAxiosError(error) && error.code === 'ECONNABORTED' ? 'ระบบตอบช้าเกินไป กรุณาลองใหม่อีกครั้ง' : 'ทำรายการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')

export function ProductModelLook({ productId, readOnly = false }: { productId?: string; readOnly?: boolean }) {
  const confirm = useConfirm()
  const [state, setState] = useState<ModelLookState | null>(null)
  const [busy, setBusy] = useState<'generate' | 'clear' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!productId) return
    let cancelled = false
    getModelLook(productId)
      .then((result) => !cancelled && setState(result))
      .catch((e) => !cancelled && setError(errorText(e)))
    return () => {
      cancelled = true
    }
  }, [productId])

  const run = async (kind: 'generate' | 'clear') => {
    if (!productId) return
    if (kind === 'clear' && !(await confirm('ล้างสีที่ AI ทำไว้ ให้โมเดลกลับเป็นสีเดิม?'))) return
    setBusy(kind)
    setError(null)
    try {
      setState(await (kind === 'generate' ? generateModelLook(productId) : clearModelLook(productId)))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const look = state?.look ?? null
  const changes = look ? Object.entries(look.materials) : []
  const blocked = !state?.model ? 'หมวดนี้ยังไม่มีไฟล์โมเดล 3D (.glb)' : !state.imageUrl ? 'สินค้านี้ยังไม่มีรูป' : null

  return (
    <section className="card p-5">
      <h2 className="mb-1 text-sm font-semibold text-gray-800">สีโมเดล 3D จากรูปสินค้า (AI)</h2>
      <p className="mb-4 text-xs text-gray-400">
        AI ดูรูปหลักของสินค้า แล้วปรับสีและพื้นผิว (โลหะ/ด้าน/เงา) ของโมเดล 3D ให้เหมือนสินค้าจริง
        ใช้กับโมเดลของสินค้านี้ หรือโมเดลตัวอย่างของหมวดถ้าสินค้านี้ยังไม่มีโมเดลของตัวเอง ใช้เวลาประมาณ 10-30 วินาที
      </p>

      {!productId ? (
        <p className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-center text-xs text-gray-400">
          บันทึกสินค้าก่อน จึงสร้างสีโมเดลได้
        </p>
      ) : !state ? (
        error ? <p className="text-xs text-rose-500">{error}</p> : <FiLoader className="animate-spin text-gray-400" />
      ) : (
        <div className="space-y-3">
          {look ? (
            <div className="flex gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
              <img src={look.imageUrl} alt="" className="h-20 w-20 shrink-0 rounded-lg border border-gray-200 bg-white object-contain" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap gap-1" title="สีที่วัดได้จากรูป">
                  {look.palette.map((c) => (
                    <span
                      key={c.hex}
                      className="h-5 rounded border border-black/10"
                      style={{ background: c.hex, width: `${Math.max(12, Math.round(c.share * 120))}px` }}
                      title={`${c.hex} · ${Math.round(c.share * 100)}%`}
                    />
                  ))}
                </div>
                <p className="text-xs text-gray-600">{look.summary}</p>
                <p className="text-[11px] text-gray-400">
                  เปลี่ยน {changes.length} วัสดุ · สร้างเมื่อ {new Date(look.generatedAt).toLocaleString('th-TH')}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-gray-400">ยังไม่ได้สร้างสี — ลูกค้าเห็นโมเดลเป็นสีเดิมของไฟล์โมเดล</p>
          )}

          {changes.length > 0 && (
            <details className="text-xs text-gray-500">
              <summary className="cursor-pointer select-none">ดูวัสดุที่เปลี่ยน</summary>
              <ul className="mt-2 space-y-1">
                {changes.map(([name, m]) => (
                  <li key={name} className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 shrink-0 rounded border border-black/10" style={{ background: m.color ?? 'transparent' }} />
                    <span className="truncate font-mono">{name}</span>
                    <span className="shrink-0 text-gray-400">
                      {[m.color, m.metalness !== undefined && `โลหะ ${m.metalness}`, m.roughness !== undefined && `ด้าน ${m.roughness}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {state.stale && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
              มีไฟล์โมเดลใหม่หลังจากสร้างสีนี้ กดสร้างใหม่เพื่อให้สีตรงกับโมเดลปัจจุบัน
            </p>
          )}
          {blocked && <p className="text-xs text-gray-400">{blocked} จึงยังสร้างสีไม่ได้</p>}
          {error && <p className="text-xs text-rose-500">{error}</p>}

          {!readOnly && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => run('generate')}
                disabled={busy !== null || Boolean(blocked)}
                className="flex items-center gap-1.5 rounded-xl bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-700 disabled:cursor-default disabled:opacity-50"
              >
                {busy === 'generate' ? <FiLoader className="animate-spin" /> : look ? <FiRefreshCw /> : <FiZap />}
                {busy === 'generate' ? 'AI กำลังดูรูปสินค้า...' : look ? 'สร้างสีใหม่' : 'สร้างสีจากรูปสินค้า'}
              </button>
              {look && (
                <button
                  type="button"
                  onClick={() => run('clear')}
                  disabled={busy !== null}
                  className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                >
                  <FiTrash2 /> ล้างสี
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
