import {
  addressLabels, listed,
  pickDistrict,
  pickProvince,
  pickSubdistrict,
  useThaiAddressTree,
  withCurrent,
  type AddressParts,
} from '../../lib/thaiAddress'
import { typed } from '../../i18n'

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-not-allowed disabled:text-gray-400'
const labelClass = 'mb-1.5 block text-sm font-medium text-gray-700'

interface Props {
  value: AddressParts
  onChange: (next: AddressParts) => void
  errors?: Partial<Record<keyof AddressParts, string>>
  /** Prefix for the `name` attributes (`address` -> `address-province`). */
  name?: string
  required?: boolean
}

/**
 * จังหวัด → อำเภอ/เขต → ตำบล/แขวง → รหัสไปรษณีย์. Each list only offers what lies inside the previous choice and
 * choosing the subdistrict fills in the postal code. Renders four cells for a two-column grid.
 */
export function ThaiAddressFields({ value, onChange, errors = {}, name = 'address', required }: Props) {
  const { tree, failed } = useThaiAddressTree()
  const labels = addressLabels(value.province)
  const districts = Object.keys(listed(tree, value.province) ?? {})
  const subdistricts = (listed(listed(tree, value.province), value.district) ?? []).map(([n]) => n)
  const loading = !tree && !failed
  const star = required ? <span className="text-rose-500"> *</span> : null
  const err = (key: keyof AddressParts) => (errors[key] ? <p className="mt-1 text-xs text-red-500">{errors[key]}</p> : null)

  return (
    <>
      <div>
        <label className={labelClass}>จังหวัด{star}</label>
        <select
          name={`${name}-province`}
          className={inputClass}
          value={value.province}
          onChange={(e) => onChange(pickProvince(e.target.value))}
        >
          <option value="">เลือกจังหวัด</option>
          {withCurrent(Object.keys(tree ?? {}), value.province).map((p) => (
            <option key={p} value={p}>
              {typed(p)}
            </option>
          ))}
        </select>
        {err('province')}
      </div>

      <div>
        <label className={labelClass}>
          {labels.district}
          {star}
        </label>
        {failed ? (
          <input name={`${name}-district`} className={inputClass} value={value.district} onChange={(e) => onChange({ ...value, district: e.target.value })} />
        ) : (
          <select
            name={`${name}-district`}
            className={inputClass}
            value={value.district}
            disabled={!value.province || (loading && !value.district)}
            onChange={(e) => onChange(pickDistrict(value, e.target.value))}
          >
            <option value="">{value.province ? `เลือก${labels.district}` : 'เลือกจังหวัดก่อน'}</option>
            {withCurrent(districts, value.district).map((d) => (
              <option key={d} value={d}>
                {typed(d)}
              </option>
            ))}
          </select>
        )}
        {err('district')}
      </div>

      <div>
        <label className={labelClass}>
          {labels.subdistrict}
          {star}
        </label>
        {failed ? (
          <input name={`${name}-subdistrict`} className={inputClass} value={value.subdistrict} onChange={(e) => onChange({ ...value, subdistrict: e.target.value })} />
        ) : (
          <select
            name={`${name}-subdistrict`}
            className={inputClass}
            value={value.subdistrict}
            disabled={!value.district || (loading && !value.subdistrict)}
            onChange={(e) => onChange(pickSubdistrict(tree, value, e.target.value))}
          >
            <option value="">{value.district ? `เลือก${labels.subdistrict}` : `เลือก${labels.district}ก่อน`}</option>
            {withCurrent(subdistricts, value.subdistrict).map((s) => (
              <option key={s} value={s}>
                {typed(s)}
              </option>
            ))}
          </select>
        )}
        {err('subdistrict')}
      </div>

      <div>
        <label className={labelClass}>
          รหัสไปรษณีย์{star}
          {!failed && value.subdistrict && <span className="font-normal text-gray-400"> (กรอกให้อัตโนมัติ)</span>}
        </label>
        <input
          type="text"
          inputMode="numeric"
          maxLength={5}
          name={`${name}-postalCode`}
          className={inputClass}
          value={value.postalCode}
          onChange={(e) => onChange({ ...value, postalCode: e.target.value })}
        />
        {err('postalCode')}
      </div>
    </>
  )
}
