import { useController, type Control, type FieldValues, type Path } from 'react-hook-form';
import { thaiProvinces } from '../../data/address/thaiProvinces';
import {
  addressLabels, listed,
  pickDistrict,
  pickProvince,
  pickSubdistrict,
  useThaiAddressTree,
  withCurrent,
  type AddressParts,
} from '../../lib/thaiAddress';
import { FormField, SelectInput, TextInput } from './FormField';

const KEYS: (keyof AddressParts)[] = ['province', 'district', 'subdistrict', 'postalCode'];
const filled = (message: string) => (value: unknown) => (typeof value === 'string' && value.trim() !== '') || message;

/**
 * จังหวัด → อำเภอ/เขต → ตำบล/แขวง → รหัสไปรษณีย์, most important first. Each list only shows what is inside the
 * previous choice, and picking the subdistrict fills in the postal code. Drop it inside a form grid: it renders
 * four grid cells and reads/writes the form's `province`, `district`, `subdistrict` and `postalCode`.
 */
export function ThaiAddressFields<T extends FieldValues>({ control }: { control: Control<T> }) {
  const field = (name: keyof AddressParts, rules: Parameters<typeof useController>[0]['rules']) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- always called four times, in the same order
    useController({ control: control as unknown as Control<FieldValues>, name: name as Path<FieldValues>, rules });
  const fields = {
    province: field('province', { validate: filled('กรุณาเลือกจังหวัด') }),
    district: field('district', { validate: filled('กรุณาเลือกอำเภอ / เขต') }),
    subdistrict: field('subdistrict', { validate: filled('กรุณาเลือกตำบล / แขวง') }),
    postalCode: field('postalCode', {
      validate: (value: unknown) => {
        const text = typeof value === 'string' ? value.trim() : '';
        if (!text) return 'กรุณากรอกข้อมูลนี้';
        return /^\d{5}$/.test(text) || 'รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก';
      },
    }),
  };
  const value = Object.fromEntries(KEYS.map((key) => [key, String(fields[key].field.value ?? '')])) as unknown as AddressParts;
  const errors = Object.fromEntries(KEYS.map((key) => [key, fields[key].fieldState.error?.message])) as Partial<Record<keyof AddressParts, string>>;
  const apply = (next: AddressParts) => {
    for (const key of KEYS) if (next[key] !== value[key]) fields[key].field.onChange(next[key]);
  };
  return <ThaiAddressInputs value={value} errors={errors} onChange={apply} />;
}

interface ThaiAddressInputsProps {
  value: AddressParts;
  errors?: Partial<Record<keyof AddressParts, string>>;
  onChange: (next: AddressParts) => void;
}

export function ThaiAddressInputs({ value, errors = {}, onChange }: ThaiAddressInputsProps) {
  const { tree, failed } = useThaiAddressTree();
  const labels = addressLabels(value.province);
  const districts = Object.keys(listed(tree, value.province) ?? {});
  const subdistricts = (listed(listed(tree, value.province), value.district) ?? []).map(([name]) => name);
  const loading = !tree && !failed;
  const waiting = (needs: string, prompt: string) => (loading ? 'กำลังโหลดรายชื่อ...' : needs ? prompt : `เลือก${prompt}ก่อน`);

  return (
    <>
      <FormField label="จังหวัด" required error={errors.province}>
        <SelectInput invalid={!!errors.province} value={value.province} autoComplete="address-level1" onChange={(e) => onChange(pickProvince(e.target.value))} name="province">
          <option value="">เลือกจังหวัด</option>
          {withCurrent([...thaiProvinces], value.province).map((province) => (
            <option key={province} value={province}>
              {province}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <FormField label={labels.district} required error={errors.district}>
        {failed ? (
          <TextInput invalid={!!errors.district} value={value.district} name="district" onChange={(e) => onChange({ ...value, district: e.target.value })} />
        ) : (
          <SelectInput
            invalid={!!errors.district}
            value={value.district}
            name="district"
            disabled={!value.province || (loading && !value.district)}
            autoComplete="address-level2"
            onChange={(e) => onChange(pickDistrict(value, e.target.value))}
          >
            <option value="">{value.province ? `เลือก${labels.district}` : waiting('', 'จังหวัด')}</option>
            {withCurrent(districts, value.district).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </SelectInput>
        )}
      </FormField>

      <FormField label={labels.subdistrict} required error={errors.subdistrict}>
        {failed ? (
          <TextInput invalid={!!errors.subdistrict} value={value.subdistrict} name="subdistrict" onChange={(e) => onChange({ ...value, subdistrict: e.target.value })} />
        ) : (
          <SelectInput
            invalid={!!errors.subdistrict}
            value={value.subdistrict}
            name="subdistrict"
            disabled={!value.district || (loading && !value.subdistrict)}
            autoComplete="address-level3"
            onChange={(e) => onChange(pickSubdistrict(tree, value, e.target.value))}
          >
            <option value="">{value.district ? `เลือก${labels.subdistrict}` : waiting('', labels.district)}</option>
            {withCurrent(subdistricts, value.subdistrict).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </SelectInput>
        )}
      </FormField>

      <FormField label="รหัสไปรษณีย์" required error={errors.postalCode} hint={!failed && value.subdistrict ? '(กรอกให้อัตโนมัติ)' : undefined}>
        <TextInput
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          name="postalCode"
          invalid={!!errors.postalCode}
          value={value.postalCode}
          onChange={(e) => onChange({ ...value, postalCode: e.target.value })}
        />
      </FormField>
    </>
  );
}
