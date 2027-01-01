import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Button, Field, styles } from '../../components/ui';
import { useAuth } from '../../state/auth';
import { Text } from '../../components/text';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [loading, setLoading] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    const found: typeof errors = {};
    if (!form.name.trim()) found.name = 'กรุณากรอกชื่อ';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) found.email = 'อีเมลไม่ถูกต้อง';
    if (!/^0\d{8,9}$/.test(form.phone.replace(/[\s-]/g, ''))) found.phone = 'เบอร์โทรไม่ถูกต้อง';
    // Same rule as the website and the backend.
    if (form.password.length < 8) found.password = 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร';
    else if (!/[A-Za-z]/.test(form.password)) found.password = 'รหัสผ่านต้องมีตัวอักษรภาษาอังกฤษอย่างน้อย 1 ตัว ไม่ใช่ตัวเลขล้วน';
    if (form.confirm !== form.password) found.confirm = 'รหัสผ่านไม่ตรงกัน';
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    try {
      await register({ name: form.name.trim(), email: form.email, phone: form.phone.replace(/[\s-]/g, ''), password: form.password });
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      Alert.alert('สมัครสมาชิกไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
        <Text style={[styles.h1, { marginBottom: 24 }]}>สร้างบัญชีใหม่</Text>
        <Field label="ชื่อ-นามสกุล" value={form.name} onChangeText={set('name')} error={errors.name} autoComplete="name" />
        <Field label="อีเมล" value={form.email} onChangeText={set('email')} error={errors.email} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Field label="เบอร์โทรศัพท์" value={form.phone} onChangeText={set('phone')} error={errors.phone} keyboardType="phone-pad" autoComplete="tel" />
        <Field label="รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)" value={form.password} onChangeText={set('password')} error={errors.password} secureTextEntry autoComplete="new-password" />
        <Field label="ยืนยันรหัสผ่าน" value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} secureTextEntry />
        <Button title="สมัครสมาชิก" loading={loading} onPress={submit} style={{ marginTop: 8 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
