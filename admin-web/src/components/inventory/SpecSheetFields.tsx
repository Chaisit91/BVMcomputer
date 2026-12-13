import { useEffect, useState } from 'react'
import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import { getSpecFields, type PartCategory, type SpecFieldDef } from '../../services/specField.service'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-default disabled:text-gray-500'

// The category's whole spec sheet, one input per field, in the backend's order
// (GET /api/spec-fields/:category). A column field (Brand, Series, ...) binds to
// its own form field(s); every other field binds to `specs.<key>`. Adding a
// field in the backend list adds it here. Rendered as grid items: place it
// inside the form's spec grid.
//
// `suggestions` offers typical values for a form field (e.g. brand) as a
// datalist; any other value can still be typed.
export function SpecSheetFields({
  category,
  register,
  errors,
  readOnly = false,
  suggestions = {},
}: {
  category: PartCategory
  // Every product form has these fields; its own field union differs per category.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: UseFormRegister<any>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  errors?: FieldErrors<any>
  readOnly?: boolean
  suggestions?: Record<string, readonly string[]>
}) {
  const [fields, setFields] = useState<SpecFieldDef[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    getSpecFields(category)
      .then((list) => alive && setFields(list))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [category])

  if (failed) {
    return <p className="text-sm text-red-500 sm:col-span-2">โหลดรายการสเปกไม่สำเร็จ ลองรีเฟรชหน้า</p>
  }
  if (!fields) {
    return <p className="text-sm text-gray-400 sm:col-span-2">กำลังโหลดรายการสเปก...</p>
  }

  const columnInput = (name: string, input: NonNullable<SpecFieldDef['input']>, placeholder?: string) => {
    // A closed set (e.g. CPU brand) — a real <select>, no default selection,
    // so the admin must actually pick one instead of silently keeping
    // whichever option happened to render first.
    if (input.options) {
      return (
        <div key={name} className="min-w-0 flex-1">
          <select disabled={readOnly} className={inputClass} defaultValue="" {...register(name)}>
            {/* Not `disabled` — some browsers skip a disabled option and fall
                back to selecting the next one, defeating the whole point of
                starting blank. Zod's enum already rejects "" on submit. */}
            <option value="">-- เลือก --</option>
            {input.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          {errors?.[name]?.message && <p className="mt-1 text-xs text-red-500">{String(errors[name]?.message)}</p>}
        </div>
      )
    }

    const suggestionList = suggestions[name]
    const listId = suggestionList ? `${category}-${name}-options` : undefined
    return (
      <div key={name} className="min-w-0 flex-1">
        <div className="relative">
          <input
            type={input.number ? 'number' : 'text'}
            step={input.step}
            list={listId}
            placeholder={placeholder}
            disabled={readOnly}
            // A numeric field defaults to 0 — select it on focus so the first
            // keystroke replaces it instead of prepending (typing "16" after
            // a lone "0" would otherwise leave "016").
            onFocus={input.number ? (e) => e.target.select() : undefined}
            className={`${inputClass} ${input.unit ? 'pr-14' : ''}`}
            {...register(name, input.number ? { valueAsNumber: true } : undefined)}
          />
          {input.unit && (
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-gray-400">
              {input.unit}
            </span>
          )}
        </div>
        {suggestionList && (
          <datalist id={listId}>
            {suggestionList.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        )}
        {errors?.[name]?.message && <p className="mt-1 text-xs text-red-500">{String(errors[name]?.message)}</p>}
      </div>
    )
  }

  return (
    <>
      {fields.map((field) => (
        <div key={field.key}>
          <label className="mb-1.5 block text-sm font-medium text-gray-700">{field.label}</label>
          {field.input ? (
            <div className="flex gap-2">
              {field.input.fields.map((name) =>
                columnInput(name, field.input!, field.input!.fields.length > 1 ? name[0].toUpperCase() + name.slice(1) : undefined),
              )}
            </div>
          ) : (
            field.multiline ? (
              <textarea
                rows={4}
                disabled={readOnly}
                placeholder="ใส่ทีละบรรทัด"
                className={inputClass}
                {...register(`specs.${field.key}`)}
              />
            ) : (
              <input type="text" disabled={readOnly} className={inputClass} {...register(`specs.${field.key}`)} />
            )
          )}
        </div>
      ))}
    </>
  )
}
