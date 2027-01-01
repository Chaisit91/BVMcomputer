import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, RefreshControl, ScrollView, View } from 'react-native';
import { api, type AddressBook } from '../lib/api';
import type { SavedAddress, TaxAddress } from '../lib/types';
import { useAuth } from '../state/auth';
import { Icon } from './Icon';
import { Appear, Pressable } from './motion';
import { SelectField, Sheet } from './select';
import { Text } from './text';
import { Button, Card, colors, Empty, ErrorState, Field, Loading, styles, useLoad } from './ui';

type Entry = SavedAddress | TaxAddress;
type Form = Record<'name' | 'taxId' | 'phone' | 'addressLine' | 'province' | 'district' | 'subdistrict' | 'postalCode', string>;
type Payer = TaxAddress['payerType'];

const nameOf = (a: Entry) => ('recipientName' in a ? a.recipientName : a.name);
export const addressText = (a: { addressLine: string; subdistrict: string; district: string; province: string; postalCode: string }) =>
  [a.addressLine, a.subdistrict, a.district, a.province, a.postalCode].filter(Boolean).join(' ');

const COPY = {
  addresses: { empty: 'ยังไม่มีที่อยู่สำหรับจัดส่ง', main: 'ตั้งเป็นที่อยู่หลักสำหรับจัดส่ง' },
  'tax-addresses': { empty: 'ยังไม่มีที่อยู่ออกใบกำกับภาษี', main: 'ตั้งเป็นที่อยู่หลักสำหรับออกใบกำกับภาษี' },
};

/** The customer's shipping addresses or tax-invoice addresses. `?add=1` (from checkout) opens the form and returns after saving. */
export function AddressBookScreen({ book }: { book: AddressBook }) {
  const { user, ready } = useAuth();
  const { add } = useLocalSearchParams<{ add?: string }>();
  const [editing, setEditing] = useState<Entry | 'new' | null>(add ? 'new' : null);
  const [busy, setBusy] = useState(false);
  const { data, error, loading, reload } = useLoad<Entry[]>(() => (book === 'addresses' ? api.addresses() : api.taxAddresses()), [book, user?.id]);

  if (!ready) return <Loading kind="rows" />;
  if (!user) return <Redirect href="/login" />;
  if (!data) return loading ? <Loading kind="rows" /> : <ErrorState message={error ?? 'โหลดไม่สำเร็จ'} onRetry={reload} />;

  const change = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
      reload();
    } catch (e) {
      Alert.alert('บันทึกไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
    } finally {
      setBusy(false);
    }
  };
  const confirmRemove = (a: Entry) =>
    Alert.alert('ลบที่อยู่นี้ใช่ไหม?', `${nameOf(a)}\n${addressText(a)}`, [
      { text: 'ไม่ลบ', style: 'cancel' },
      { text: 'ลบ', style: 'destructive', onPress: () => void change(() => api.removeAddress(book, a.id)) },
    ]);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
        {data.length === 0 ? <Empty message={COPY[book].empty} /> : null}
        {data.map((a, i) => (
          <Appear key={a.id} delay={i * 50}>
            <Card style={{ gap: 6 }}>
              <View style={[styles.row, { justifyContent: 'space-between', gap: 10 }]}>
                <Text style={{ flex: 1, fontWeight: '700', color: colors.text }}>{nameOf(a)}</Text>
                {a.isDefault ? (
                  <View style={{ backgroundColor: colors.primarySoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary }}>ที่อยู่หลัก</Text>
                  </View>
                ) : null}
              </View>
              {'taxId' in a ? <Text style={styles.muted}>เลขผู้เสียภาษี {a.taxId}</Text> : null}
              <Text style={styles.muted}>{a.phone}</Text>
              <Text style={{ color: colors.text, lineHeight: 21 }}>{addressText(a)}</Text>
              <View style={[styles.row, { gap: 20, marginTop: 4 }]}>
                <LinkText label="แก้ไข" onPress={() => setEditing(a)} />
                {a.isDefault ? null : <LinkText label="ตั้งเป็นที่อยู่หลัก" disabled={busy} onPress={() => void change(() => api.defaultAddress(book, a.id))} />}
                <LinkText label="ลบ" danger disabled={busy} onPress={() => confirmRemove(a)} />
              </View>
            </Card>
          </Appear>
        ))}
        <Button title="เพิ่มที่อยู่" variant={data.length ? 'outline' : 'primary'} onPress={() => setEditing('new')} />
      </ScrollView>
      {editing ? (
        <AddressForm
          book={book}
          entry={editing === 'new' ? null : editing}
          // The first address and the current main one stay the main one.
          lockDefault={data.length === 0 || (editing !== 'new' && editing.isDefault)}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            if (add && router.canGoBack()) router.back();
            else reload();
          }}
        />
      ) : null}
    </View>
  );
}

function LinkText({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={10}>
      <Text style={{ fontSize: 14, fontWeight: '600', color: danger ? colors.danger : colors.primary }}>{label}</Text>
    </Pressable>
  );
}

// The full list of provinces, districts and subdistricts; read the first time a form opens.
type Tree = Record<string, Record<string, [string, string][]>>;
const addressTree = () => require('../data/thaiAddress.json') as Tree;
/** An address typed before the list existed stays selectable. */
const withCurrent = (names: string[], current: string) => (current && !names.includes(current) ? [current, ...names] : names);

function AddressForm({ book, entry, lockDefault, onClose, onSaved }: { book: AddressBook; entry: Entry | null; lockDefault: boolean; onClose: () => void; onSaved: () => void }) {
  const tax = book === 'tax-addresses';
  const [form, setForm] = useState<Form>({
    name: entry ? nameOf(entry) : '',
    taxId: entry && 'taxId' in entry ? entry.taxId : '',
    phone: entry?.phone ?? '',
    addressLine: entry?.addressLine ?? '',
    province: entry?.province ?? '',
    district: entry?.district ?? '',
    subdistrict: entry?.subdistrict ?? '',
    postalCode: entry?.postalCode ?? '',
  });
  const [payerType, setPayerType] = useState<Payer>(entry && 'payerType' in entry ? entry.payerType : 'individual');
  const [isDefault, setIsDefault] = useState(lockDefault || !!entry?.isDefault);
  const [errors, setErrors] = useState<Partial<Form>>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const set = (change: Partial<Form>) => {
    setForm((f) => ({ ...f, ...change }));
    // A field stops being red once it's being corrected (and a subdistrict also fills in the postal code).
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.entries(change).filter(([, v]) => v).map(([key]) => [key, undefined])) }));
    setFailed(null);
  };

  const tree = addressTree();
  const districts = tree[form.province] ?? {};
  const subdistricts = districts[form.district] ?? [];
  const bangkok = form.province === 'กรุงเทพมหานคร';
  const company = payerType === 'company';

  const save = async () => {
    const found: Partial<Form> = {};
    for (const key of Object.keys(form) as (keyof Form)[]) if ((key !== 'taxId' || tax) && !form[key].trim()) found[key] = 'กรุณากรอกข้อมูลนี้';
    const phone = form.phone.replace(/[\s-]/g, '');
    const taxId = form.taxId.replace(/[\s-]/g, '');
    if (phone && !/^0\d{8,9}$/.test(phone)) found.phone = 'เบอร์โทรศัพท์ไม่ถูกต้อง';
    if (tax && taxId && !/^\d{13}$/.test(taxId)) found.taxId = 'เลขประจำตัวผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก';
    if (form.postalCode && !/^\d{5}$/.test(form.postalCode.trim())) found.postalCode = 'รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก';
    setErrors(found);
    setFailed(null);
    if (Object.keys(found).length) return setFailed('กรุณาตรวจข้อมูลที่ขึ้นสีแดง');
    setSaving(true);
    try {
      const { subdistrict, district, province } = form;
      const shared = { phone, addressLine: form.addressLine.trim(), subdistrict, district, province, postalCode: form.postalCode.trim(), isDefault };
      await api.saveAddress(book, tax ? { ...shared, payerType, name: form.name.trim(), taxId } : { ...shared, recipientName: form.name.trim() }, entry?.id);
      onSaved();
    } catch (e) {
      setFailed(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ กรุณาลองใหม่');
      setSaving(false);
    }
  };

  return (
    <Sheet title={entry ? 'แก้ไขที่อยู่' : 'เพิ่มที่อยู่'} onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 0 }}>
        {tax ? (
          <View style={[styles.row, { gap: 20, marginBottom: 14 }]}>
            {(['individual', 'company'] as const).map((type) => (
              <Pressable key={type} onPress={() => setPayerType(type)} style={[styles.row, { gap: 8 }]}>
                <Icon name={payerType === type ? 'radioOn' : 'radioOff'} size={20} color={colors.primary} />
                <Text style={{ color: colors.text }}>{type === 'company' ? 'นิติบุคคล' : 'บุคคลธรรมดา'}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Field label={!tax ? 'ชื่อผู้รับ' : company ? 'ชื่อบริษัท / นิติบุคคล' : 'ชื่อ-นามสกุล'} value={form.name} error={errors.name} maxLength={150} onChangeText={(name) => set({ name })} />
        {tax ? <Field label={company ? 'เลขประจำตัวผู้เสียภาษี (13 หลัก)' : 'เลขประจำตัวผู้เสียภาษี (เลขบัตรประชาชน 13 หลัก)'} value={form.taxId} error={errors.taxId} maxLength={17} keyboardType="number-pad" onChangeText={(taxId) => set({ taxId })} /> : null}
        <Field label="เบอร์โทรศัพท์" placeholder="08X-XXX-XXXX" value={form.phone} error={errors.phone} maxLength={15} keyboardType="phone-pad" autoComplete="tel" onChangeText={(phone) => set({ phone })} />
        <Field label="ที่อยู่ (บ้านเลขที่ หมู่บ้าน ซอย ถนน)" value={form.addressLine} error={errors.addressLine} maxLength={200} multiline onChangeText={(addressLine) => set({ addressLine })} />
        <SelectField label="จังหวัด" value={form.province} error={errors.province} options={withCurrent(Object.keys(tree), form.province)} onChange={(province) => set({ province, district: '', subdistrict: '', postalCode: '' })} />
        <SelectField label={bangkok ? 'เขต' : 'อำเภอ / เขต'} value={form.district} error={errors.district} disabled={!form.province} options={withCurrent(Object.keys(districts), form.district)} onChange={(district) => set({ district, subdistrict: '', postalCode: '' })} />
        <SelectField
          label={bangkok ? 'แขวง' : 'ตำบล / แขวง'}
          value={form.subdistrict}
          error={errors.subdistrict}
          disabled={!form.district}
          options={withCurrent(subdistricts.map(([name]) => name), form.subdistrict)}
          onChange={(subdistrict) => set({ subdistrict, postalCode: subdistricts.find(([name]) => name === subdistrict)?.[1] ?? form.postalCode })}
        />
        <Field label="รหัสไปรษณีย์" value={form.postalCode} error={errors.postalCode} maxLength={5} keyboardType="number-pad" onChangeText={(postalCode) => set({ postalCode })} />
        <Pressable disabled={lockDefault} onPress={() => setIsDefault((v) => !v)} style={[styles.row, { gap: 8, marginBottom: 16, opacity: lockDefault ? 0.6 : 1 }]}>
          <Icon name={isDefault ? 'checkSquare' : 'square'} size={20} color={colors.primary} />
          <Text style={{ flex: 1, color: colors.text }}>{COPY[book].main}</Text>
        </Pressable>
        {failed ? <Text style={[styles.error, { marginBottom: 10 }]}>{failed}</Text> : null}
        <Button title="บันทึก" loading={saving} onPress={() => void save()} />
      </ScrollView>
    </Sheet>
  );
}
