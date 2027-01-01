import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Button, colors, Field, styles } from '../../components/ui';
import { useAuth } from '../../state/auth';
import { Text } from '../../components/text';

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      Alert.alert('กรุณากรอกอีเมลและรหัสผ่าน');
      return;
    }
    setLoading(true);
    try {
      await login(email, password);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      Alert.alert('เข้าสู่ระบบไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
        <Text style={[styles.h1, { marginBottom: 4 }]}>ยินดีต้อนรับกลับ</Text>
        <Text style={[styles.muted, { marginBottom: 24 }]}>เข้าสู่ระบบด้วยบัญชีเดียวกับเว็บไซต์ร้าน</Text>
        <Field label="อีเมล" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Field label="รหัสผ่าน" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={submit} />
        <Button title="เข้าสู่ระบบ" loading={loading} onPress={submit} style={{ marginTop: 8 }} />
        <Link href="/forgot-password" style={{ color: colors.primary, textAlign: 'center', marginTop: 16 }}>
          ลืมรหัสผ่าน?
        </Link>
        <Text style={[styles.muted, { textAlign: 'center', marginTop: 24 }]}>
          ยังไม่มีบัญชี?{' '}
          <Link href="/register" replace style={{ color: colors.primary, fontWeight: '600' }}>
            สมัครสมาชิก
          </Link>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
