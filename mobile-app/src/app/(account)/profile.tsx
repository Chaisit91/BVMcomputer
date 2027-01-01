import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Icon } from '../../components/Icon';
import { Pressable } from '../../components/motion';
import { Chip } from '../../components/select';
import { Text } from '../../components/text';
import { Button, Card, colors, ErrorState, Field, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import { pickImage, shrinkImage } from '../../lib/pickImage';
import type { Gender, UserProfile } from '../../lib/types';
import { useAuth } from '../../state/auth';

const GENDERS: { id: Gender | null; label: string }[] = [
  { id: null, label: 'ไม่ระบุ' },
  { id: 'male', label: 'ชาย' },
  { id: 'female', label: 'หญิง' },
  { id: 'other', label: 'อื่นๆ' },
];

const validDate = (v: string) => {
  const date = new Date(`${v}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(v) && v >= '1900-01-01' && date <= new Date();
};

export default function ProfileScreen() {
  const { user, ready } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api.profile(), [user?.id]);
  if (!ready) return <Loading />;
  if (!user) return <Redirect href="/login" />;
  if (!data) return loading ? <Loading kind="rows" /> : <ErrorState message={error ?? 'โหลดไม่สำเร็จ'} onRetry={reload} />;
  return <ProfileForm profile={data} />;
}

function ProfileForm({ profile }: { profile: UserProfile }) {
  const { updateUser } = useAuth();
  const [form, setForm] = useState({ firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone, birthDate: profile.birthDate ?? '' });
  const [gender, setGender] = useState<Gender | null>(profile.gender ?? null);
  const [avatar, setAvatar] = useState(profile.avatarUrl);
  const [errors, setErrors] = useState<Partial<typeof form>>({});
  const [busy, setBusy] = useState<'save' | 'avatar' | null>(null);
  const set = (key: keyof typeof form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  useEffect(() => setAvatar(profile.avatarUrl), [profile.avatarUrl]);

  const save = async () => {
    const found: typeof errors = {};
    if (!form.firstName.trim()) found.firstName = 'กรุณากรอกชื่อ';
    if (!form.lastName.trim()) found.lastName = 'กรุณากรอกนามสกุล';
    const phone = form.phone.replace(/[\s-]/g, '');
    if (!/^0\d{8,9}$/.test(phone)) found.phone = 'เบอร์โทรศัพท์ไม่ถูกต้อง';
    if (form.birthDate && !validDate(form.birthDate)) found.birthDate = 'กรอกเป็น ปี ค.ศ.-เดือน-วัน เช่น 1999-12-31';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy('save');
    try {
      const saved = await api.updateProfile({ firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone, birthDate: form.birthDate || null, gender });
      updateUser({ name: `${saved.firstName} ${saved.lastName}`.trim() });
      Alert.alert('บันทึกแล้ว', 'อัปเดตข้อมูลส่วนตัวเรียบร้อย');
      if (router.canGoBack()) router.back();
    } catch (e) {
      Alert.alert('บันทึกไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
    } finally {
      setBusy(null);
    }
  };

  const changeAvatar = async () => {
    const asset = await pickImage();
    if (!asset) return;
    setBusy('avatar');
    try {
      const { avatarUrl } = await api.uploadAvatar(await shrinkImage(asset, 'avatar.jpg', 800));
      setAvatar(avatarUrl);
      updateUser({ avatarUrl });
    } catch (e) {
      Alert.alert('เปลี่ยนรูปไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
    } finally {
      setBusy(null);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 8 }}>
          {avatar ? <Image source={{ uri: avatar }} style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: colors.border }} contentFit="cover" transition={250} /> : <Icon name="personCircle" size={88} color={colors.muted} />}
          <Pressable disabled={busy !== null} onPress={() => void changeAvatar()} hitSlop={8}>
            <Text style={{ color: colors.primary, fontWeight: '600' }}>{busy === 'avatar' ? 'กำลังอัปโหลด...' : 'เปลี่ยนรูปโปรไฟล์'}</Text>
          </Pressable>
        </View>
        <Card>
          <Field label="ชื่อ" value={form.firstName} error={errors.firstName} maxLength={50} autoComplete="given-name" onChangeText={set('firstName')} />
          <Field label="นามสกุล" value={form.lastName} error={errors.lastName} maxLength={50} autoComplete="family-name" onChangeText={set('lastName')} />
          <Field label="อีเมล (ใช้เข้าสู่ระบบ แก้ไขไม่ได้)" value={profile.email} editable={false} style={{ backgroundColor: colors.bg, color: colors.muted }} />
          <Field label="เบอร์โทรศัพท์" value={form.phone} error={errors.phone} maxLength={15} keyboardType="phone-pad" autoComplete="tel" onChangeText={set('phone')} />
          <Field label="วันเกิด (ไม่บังคับ)" value={form.birthDate} error={errors.birthDate} placeholder="ปี ค.ศ.-เดือน-วัน เช่น 1999-12-31" maxLength={10} keyboardType="numbers-and-punctuation" onChangeText={set('birthDate')} />
          <Text style={styles.label}>เพศ (ไม่บังคับ)</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {GENDERS.map((g) => (
              <Chip key={g.label} label={g.label} active={gender === g.id} onPress={() => setGender(g.id)} />
            ))}
          </View>
        </Card>
        <Button title="บันทึก" loading={busy === 'save'} disabled={busy !== null} onPress={() => void save()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
