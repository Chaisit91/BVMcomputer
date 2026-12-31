import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, colors, Field, styles } from '../../components/ui';
import { api } from '../../lib/api';
import { formatBaht } from '../../lib/format';
import type { PaymentMethodId, ShippingAddress, ShippingMethodId } from '../../lib/types';
import { useAuth } from '../../state/auth';
import { useCart } from '../../state/cart';

// Same fees the backend charges (customer-order.repository.ts) — the backend's total is still the one charged.
const SHIPPING: { id: ShippingMethodId; label: string; note: string; fee: number }[] = [
  { id: 'standard', label: 'จัดส่งปกติ', note: '3-5 วันทำการ', fee: 0 },
  { id: 'express', label: 'จัดส่งด่วน', note: '1-2 วันทำการ', fee: 50 },
];
const PAYMENTS: { id: PaymentMethodId; label: string; note: string; fee: number }[] = [
  { id: 'qr', label: 'QR พร้อมเพย์', note: 'สแกนจ่ายด้วยแอปธนาคาร แล้วแนบสลิป', fee: 0 },
  { id: 'cod', label: 'เก็บเงินปลายทาง', note: 'ค่าธรรมเนียม 50 บาท', fee: 50 },
];

const EMPTY: ShippingAddress = { fullName: '', phone: '', address: '', subdistrict: '', district: '', province: '', postalCode: '' };
const LABELS: Record<keyof ShippingAddress, string> = {
  fullName: 'ชื่อผู้รับ',
  phone: 'เบอร์โทรศัพท์',
  address: 'ที่อยู่ (บ้านเลขที่ หมู่บ้าน ซอย ถนน)',
  subdistrict: 'ตำบล/แขวง',
  district: 'อำเภอ/เขต',
  province: 'จังหวัด',
  postalCode: 'รหัสไปรษณีย์',
};

function validate(a: ShippingAddress): Partial<Record<keyof ShippingAddress, string>> {
  const errors: Partial<Record<keyof ShippingAddress, string>> = {};
  for (const key of Object.keys(LABELS) as (keyof ShippingAddress)[]) {
    if (!a[key].trim()) errors[key] = `กรุณากรอก${LABELS[key].split(' ')[0]}`;
  }
  if (a.phone && !/^0\d{8,9}$/.test(a.phone.replace(/[\s-]/g, ''))) errors.phone = 'เบอร์โทรไม่ถูกต้อง';
  if (a.postalCode && !/^\d{5}$/.test(a.postalCode.trim())) errors.postalCode = 'รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก';
  return errors;
}

export default function CheckoutScreen() {
  const { user } = useAuth();
  const cart = useCart();
  const [address, setAddress] = useState<ShippingAddress>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof ShippingAddress, string>>>({});
  const [shipping, setShipping] = useState<ShippingMethodId>('standard');
  const [payment, setPayment] = useState<PaymentMethodId>('qr');
  const [saveAddress, setSaveAddress] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  // As on the website: pressing order again after a lost reply sends the same key, so no second order is made.
  const attempt = useRef<{ body: string; key: string } | null>(null);

  // Start from the customer's default saved address, if they have one.
  useEffect(() => {
    if (!user) return;
    api
      .addresses()
      .then((list) => {
        const a = list.find((x) => x.isDefault) ?? list[0];
        if (!a) return;
        setAddress({
          fullName: a.recipientName,
          phone: a.phone,
          address: a.addressLine,
          subdistrict: a.subdistrict,
          district: a.district,
          province: a.province,
          postalCode: a.postalCode,
        });
        setSaveAddress(false);
      })
      .catch(() => {});
  }, [user]);

  if (!user) return <Redirect href="/login" />;
  if (cart.items.length === 0) return <Redirect href="/cart" />;

  const fee = (SHIPPING.find((s) => s.id === shipping)?.fee ?? 0) + (PAYMENTS.find((p) => p.id === payment)?.fee ?? 0);
  const total = cart.subtotal + fee;

  const submit = async () => {
    const found = validate(address);
    setErrors(found);
    if (Object.keys(found).length) {
      Alert.alert('ข้อมูลไม่ครบ', 'กรุณากรอกที่อยู่จัดส่งให้ครบถ้วน');
      return;
    }
    setSubmitting(true);
    try {
      const request = {
        items: cart.items.map((i) => ({ productId: i.productId, category: i.category, quantity: i.quantity, unitPrice: i.price })),
        shippingAddress: { ...address, phone: address.phone.replace(/[\s-]/g, '') },
        shippingMethod: shipping,
        paymentMethod: payment,
        saveAddress,
      };
      const body = JSON.stringify(request);
      if (attempt.current?.body !== body) attempt.current = { body, key: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
      const order = await api.createOrder(request, attempt.current.key);
      attempt.current = null;
      cart.clear();
      if (payment === 'qr') {
        router.replace(`/payment/${order.orderId}`);
      } else {
        router.replace(`/orders/${order.orderId}`);
        Alert.alert('สั่งซื้อสำเร็จ', `หมายเลขคำสั่งซื้อ ${order.orderNumber ?? ''}\nยอดชำระปลายทาง ${formatBaht(order.total)}`);
      }
    } catch (e) {
      Alert.alert('สั่งซื้อไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={[styles.h2, { marginBottom: 12 }]}>ที่อยู่จัดส่ง</Text>
          {(Object.keys(LABELS) as (keyof ShippingAddress)[]).map((key) => (
            <Field
              key={key}
              label={LABELS[key]}
              value={address[key]}
              error={errors[key]}
              onChangeText={(v) => setAddress((a) => ({ ...a, [key]: v }))}
              keyboardType={key === 'phone' ? 'phone-pad' : key === 'postalCode' ? 'number-pad' : 'default'}
              maxLength={key === 'postalCode' ? 5 : undefined}
              multiline={key === 'address'}
            />
          ))}
          <Pressable style={[styles.row, { gap: 8 }]} onPress={() => setSaveAddress((v) => !v)}>
            <Ionicons name={saveAddress ? 'checkbox' : 'square-outline'} size={22} color={colors.primary} />
            <Text style={{ color: colors.text }}>บันทึกที่อยู่นี้ไว้ใช้ครั้งหน้า</Text>
          </Pressable>
        </Card>

        <Card>
          <Text style={[styles.h2, { marginBottom: 12 }]}>วิธีจัดส่ง</Text>
          {SHIPPING.map((s) => (
            <Option key={s.id} active={shipping === s.id} label={s.label} note={s.note} right={s.fee ? formatBaht(s.fee) : 'ฟรี'} onPress={() => setShipping(s.id)} />
          ))}
        </Card>

        <Card>
          <Text style={[styles.h2, { marginBottom: 12 }]}>วิธีชำระเงิน</Text>
          {PAYMENTS.map((p) => (
            <Option key={p.id} active={payment === p.id} label={p.label} note={p.note} onPress={() => setPayment(p.id)} />
          ))}
        </Card>

        <Card>
          <Text style={[styles.h2, { marginBottom: 12 }]}>สรุปคำสั่งซื้อ</Text>
          {cart.items.map((i) => (
            <View key={i.productId} style={[styles.row, { justifyContent: 'space-between', gap: 12, marginBottom: 6 }]}>
              <Text numberOfLines={1} style={{ flex: 1, color: colors.text }}>
                {i.quantity} × {i.name}
              </Text>
              <Text style={{ color: colors.text }}>{formatBaht(i.price * i.quantity)}</Text>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
          <SummaryRow label="ค่าสินค้า" value={formatBaht(cart.subtotal)} />
          <SummaryRow label="ค่าจัดส่งและค่าธรรมเนียม" value={fee ? formatBaht(fee) : 'ฟรี'} />
          <View style={[styles.row, { justifyContent: 'space-between', marginTop: 6 }]}>
            <Text style={[styles.h2, { fontSize: 16 }]}>ยอดรวม</Text>
            <Text style={[styles.price, { fontSize: 20 }]}>{formatBaht(total)}</Text>
          </View>
        </Card>

        <Button title={payment === 'qr' ? 'สั่งซื้อและไปหน้าชำระเงิน' : 'ยืนยันการสั่งซื้อ'} loading={submitting} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Option({ active, label, note, right, onPress }: { active: boolean; label: string; note: string; right?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.row,
        {
          gap: 10,
          padding: 12,
          borderRadius: 10,
          borderWidth: 1,
          marginBottom: 8,
          borderColor: active ? colors.primary : colors.border,
          backgroundColor: active ? colors.primarySoft : colors.card,
        },
      ]}
    >
      <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '600' }}>{label}</Text>
        <Text style={styles.muted}>{note}</Text>
      </View>
      {right ? <Text style={{ color: colors.text }}>{right}</Text> : null}
    </Pressable>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 4 }]}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={{ color: colors.text }}>{value}</Text>
    </View>
  );
}
