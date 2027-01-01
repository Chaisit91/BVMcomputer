import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Button, Field, styles } from '../../components/ui';
import { Text } from '../../components/text';
import { api } from '../../lib/api';

/** Asks for the reset link. The link in the email opens the website, where the new password is set. */
export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim()) {
      Alert.alert('กรุณากรอกอีเมล');
      return;
    }
    setLoading(true);
    try {
      const { message } = await api.forgotPassword(email.trim());
      Alert.alert('ตรวจอีเมลของคุณ', message);
      router.back();
    } catch (e) {
      Alert.alert('ส่งลิงก์ไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
        <Text style={[styles.muted, { marginBottom: 16 }]}>กรอกอีเมลที่สมัครไว้ เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้</Text>
        <Field label="อีเมล" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" onSubmitEditing={submit} />
        <Button title="ส่งลิงก์" loading={loading} onPress={submit} style={{ marginTop: 8 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
