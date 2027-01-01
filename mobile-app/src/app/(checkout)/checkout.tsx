import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { addressText } from '../../components/AddressBookScreen';
import { Icon } from '../../components/Icon';
import { Pressable } from '../../components/motion';
import { Text, TextInput } from '../../components/text';
import { Button, Card, colors, Loading, styles } from '../../components/ui';
import { api } from '../../lib/api';
import { formatBaht } from '../../lib/format';
import type { PaymentMethodId, SavedAddress, ShippingMethodId, TaxAddress } from '../../lib/types';
import { useAuth } from '../../state/auth';
import { useCart } from '../../state/cart';

// Same choices as the storefront; the backend's total is still the one charged.
const SHIPPING: { id: ShippingMethodId; label: string; note: string; fee: number }[] = [
  { id: 'standard', label: 'จัดส่งมาตรฐาน', note: '1 - 3 วันทำการ', fee: 0 },
  { id: 'express', label: 'จัดส่งด่วน', note: 'ภายใน 1 วัน', fee: 50 },
];

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
/** The one picked before, if it is still there; otherwise the main address. */
const pick = <T extends { id: string; isDefault: boolean }>(list: T[], id: string | null) => (list.find((a) => a.id === id) ?? list.find((a) => a.isDefault) ?? list[0])?.id ?? null;

export default function CheckoutScreen() {
  const { user, ready } = useAuth();
  const cart = useCart();
  const params = useLocalSearchParams<{ buyNow?: string }>();
  const items = params.buyNow ? (cart.buyNow ? [cart.buyNow] : []) : cart.selected;
  const subtotal = items.reduce((n, i) => n + i.price * i.quantity, 0);

  const [addresses, setAddresses] = useState<SavedAddress[] | null>(null);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [wantsTax, setWantsTax] = useState(false);
  const [taxAddresses, setTaxAddresses] = useState<TaxAddress[] | null>(null);
  const [taxId, setTaxId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [shipping, setShipping] = useState<ShippingMethodId | null>(null);
  const [payment, setPayment] = useState<PaymentMethodId | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string>();
  const [couponBusy, setCouponBusy] = useState(false);
  const [mailSent, setMailSent] = useState(false);
  /** The accepted code, and the subtotal it was accepted for. */
  const [coupon, setCoupon] = useState<{ code: string; discount: number; subtotal: number } | null>(null);
  /** The last order sent. Sending the very same one again reuses its key, so it can't be placed twice. */
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const done = useRef(false);

  const userId = user?.id;
  const { refresh } = cart;
  // Also when coming back from adding an address.
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      setLoadError(null);
      void refresh();
      Promise.all([api.addresses(), api.taxAddresses()]).then(
        ([shippingList, taxList]) => {
          setAddresses(shippingList);
          setTaxAddresses(taxList);
          setAddressId((id) => pick(shippingList, id));
          setTaxId((id) => pick(taxList, id));
        },
        (e) => setLoadError(message(e, 'โหลดที่อยู่ไม่สำเร็จ')),
      );
    }, [userId, refresh]),
  );

  const applyCoupon = async (code: string) => {
    if (!code) return;
    setCouponBusy(true);
    setCouponError(undefined);
    setMailSent(false);
    try {
      const result = await api.validateCoupon(code, subtotal);
      setCoupon(result.valid ? { code, discount: result.discount, subtotal } : null);
      if (!result.valid) setCouponError(result.message || 'ใช้โค้ดนี้ไม่ได้');
    } catch (e) {
      setCoupon(null);
      setCouponError(message(e, 'ตรวจสอบโค้ดไม่สำเร็จ'));
    } finally {
      setCouponBusy(false);
    }
  };
  // A price change can change what the code gives, or make it invalid.
  useEffect(() => {
    if (coupon && coupon.subtotal !== subtotal && !done.current) void applyCoupon(coupon.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  if (!ready) return <Loading kind="rows" />;
  if (!user) return <Redirect href="/login" />;
  if (items.length === 0 && !done.current) return <Redirect href="/cart" />;

  const fee = SHIPPING.find((s) => s.id === shipping)?.fee ?? 0;
  const applied = coupon?.subtotal === subtotal ? coupon : null;
  const discount = applied?.discount ?? 0;
  const total = Math.max(0, subtotal - discount) + fee;
  const address = addresses?.find((a) => a.id === addressId);
  const taxAddress = taxAddresses?.find((a) => a.id === taxId);
  const problem = !address
    ? 'กรุณาเลือกที่อยู่จัดส่ง'
    : wantsTax && !taxAddress
      ? 'กรุณาเลือกที่อยู่ออกใบกำกับภาษี'
      : !shipping
        ? 'กรุณาเลือกวิธีจัดส่ง'
        : !payment
          ? 'กรุณาเลือกวิธีชำระเงิน'
          : !accepted
            ? 'กรุณายอมรับนโยบายส่วนตัวและข้อตกลงในการใช้บริการ'
            : null;

  const submit = async () => {
    if (problem || !address || !shipping || !payment) return Alert.alert('ข้อมูลยังไม่ครบ', problem ?? '');
    const ordered = items.map((i) => i.productId);
    const { id: _id, isDefault: _main, ...taxInvoice } = taxAddress ?? ({} as TaxAddress);
    const order = {
      items: items.map((i) => ({ productId: i.productId, category: i.category, quantity: i.quantity, unitPrice: i.price })),
      shippingAddress: {
        fullName: address.recipientName,
        phone: address.phone,
        address: address.addressLine,
        subdistrict: address.subdistrict,
        district: address.district,
        province: address.province,
        postalCode: address.postalCode,
      },
      shippingMethod: shipping,
      paymentMethod: payment,
      saveAddress: false,
      ...(applied ? { couponCode: applied.code } : {}),
      ...(wantsTax ? { taxInvoice } : {}),
    };
    const body = JSON.stringify(order);
    if (attempt.current?.body !== body) attempt.current = { body, key: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
    setSubmitting(true);
    try {
      const created = await api.createOrder(order, attempt.current.key);
      attempt.current = null;
      done.current = true;
      router.replace(`/payment/${created.orderId}`);
      if (params.buyNow) cart.setBuyNow(null);
      else cart.remove(...ordered);
    } catch (e) {
      Alert.alert('สั่งซื้อไม่สำเร็จ', message(e, 'กรุณาลองใหม่'));
      void refresh(); // Prices or stock may be what changed.
      setSubmitting(false);
    }
  };

  const resendMail = async () => {
    setCouponBusy(true);
    try {
      await api.resendVerification();
      setMailSent(true);
    } catch (e) {
      Alert.alert('ส่งอีเมลไม่สำเร็จ', message(e, 'กรุณาลองใหม่'));
    } finally {
      setCouponBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={[styles.h2, { marginBottom: 12 }]}>ที่อยู่จัดส่ง</Text>
          {loadError ? <Text style={[styles.error, { marginBottom: 8 }]}>{loadError}</Text> : null}
          {!addresses && !loadError ? <Text style={[styles.muted, { marginBottom: 8 }]}>กำลังโหลดที่อยู่...</Text> : null}
          {addresses?.map((a) => (
            <Option key={a.id} active={a.id === addressId} label={`${a.recipientName}  ${a.phone}`} note={addressText(a)} onPress={() => setAddressId(a.id)} />
          ))}
          <Button title="เพิ่มที่อยู่" variant="outline" style={{ height: 42 }} onPress={() => router.push('/addresses?add=1')} />
        </Card>

        <Card>
          <Check on={wantsTax} onPress={() => setWantsTax((v) => !v)}>
            <Text style={{ color: colors.text, fontWeight: '600' }}>ขอใบกำกับภาษี</Text>
          </Check>
          {wantsTax ? (
            <View style={{ marginTop: 12 }}>
              {taxAddresses?.map((a) => (
                <Option key={a.id} active={a.id === taxId} label={`${a.name} (${a.taxId})`} note={addressText(a)} onPress={() => setTaxId(a.id)} />
              ))}
              <Button title="เพิ่มที่อยู่ออกใบกำกับภาษี" variant="outline" style={{ height: 42 }} onPress={() => router.push('/tax-addresses?add=1')} />
            </View>
          ) : null}
        </Card>

        <Card>
          <Text style={[styles.h2, { marginBottom: 12 }]}>วิธีจัดส่ง</Text>
          {SHIPPING.map((s) => (
            <Option key={s.id} active={shipping === s.id} label={s.label} note={s.note} right={s.fee ? formatBaht(s.fee) : 'ฟรี'} onPress={() => setShipping(s.id)} />
          ))}
        </Card>

        <Card>
          <Text style={[styles.h2, { marginBottom: 12 }]}>วิธีชำระเงิน</Text>
          <Option active={payment === 'qr'} label="QR Payment" note="สแกน QR ผ่านแอปธนาคาร" onPress={() => setPayment('qr')} />
        </Card>

        <Card>
          <Text style={[styles.h2, { marginBottom: 12 }]}>โค้ดส่วนลด</Text>
          {applied ? (
            <View style={[styles.row, { justifyContent: 'space-between', gap: 12 }]}>
              <Text style={{ flex: 1, color: colors.success, fontWeight: '600' }}>
                {applied.code} ลด {formatBaht(applied.discount)}
              </Text>
              <Pressable hitSlop={8} onPress={() => setCoupon(null)}>
                <Text style={{ color: colors.muted, textDecorationLine: 'underline' }}>ไม่ใช้โค้ดนี้</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={[styles.row, { gap: 8 }]}>
                <TextInput
                  value={couponInput}
                  onChangeText={setCouponInput}
                  placeholder="กรอกโค้ดส่วนลด"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={[styles.input, { flex: 1 }]}
                />
                <Button title="ใช้โค้ด" variant="outline" loading={couponBusy} disabled={!couponInput.trim()} onPress={() => void applyCoupon(couponInput.trim())} />
              </View>
              {couponError ? <Text style={styles.error}>{couponError}</Text> : null}
              {couponError?.includes('ยืนยันอีเมล') ? (
                mailSent ? (
                  <Text style={[styles.muted, { marginTop: 6 }]}>ส่งลิงก์ไปที่อีเมลแล้ว กดลิงก์แล้วกลับมาใช้โค้ดอีกครั้ง (ถ้าไม่เจอ ดูในจดหมายขยะ)</Text>
                ) : (
                  <Pressable hitSlop={8} disabled={couponBusy} onPress={() => void resendMail()} style={{ marginTop: 6 }}>
                    <Text style={{ color: colors.primary, fontWeight: '600' }}>ส่งลิงก์ยืนยันอีเมลอีกครั้ง</Text>
                  </Pressable>
                )
              ) : null}
            </>
          )}
        </Card>

        <Card>
          <Text style={[styles.h2, { marginBottom: 12 }]}>สรุปคำสั่งซื้อ</Text>
          {items.map((i) => (
            <View key={i.productId} style={[styles.row, { justifyContent: 'space-between', gap: 12, marginBottom: 6 }]}>
              <Text numberOfLines={2} style={{ flex: 1, color: colors.text }}>
                {i.quantity} × {i.name}
              </Text>
              <Text style={{ color: colors.text }}>{formatBaht(i.price * i.quantity)}</Text>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
          <SummaryRow label="ค่าสินค้า" value={formatBaht(subtotal)} />
          {discount ? <SummaryRow label="ส่วนลด" value={`-${formatBaht(discount)}`} /> : null}
          <SummaryRow label="ค่าจัดส่ง" value={!shipping ? 'ยังไม่ได้เลือก' : fee ? formatBaht(fee) : 'ฟรี'} />
          <View style={[styles.row, { justifyContent: 'space-between', marginTop: 6 }]}>
            <Text style={[styles.h2, { fontSize: 16 }]}>ยอดรวม</Text>
            <Text style={[styles.price, { fontSize: 20 }]}>{formatBaht(total)}</Text>
          </View>
        </Card>

        <Check on={accepted} onPress={() => setAccepted((v) => !v)}>
          <Text style={{ color: colors.text, lineHeight: 22 }}>
            ฉันยอมรับ
            <Text style={{ color: colors.primary, textDecorationLine: 'underline' }} onPress={() => router.push('/info/privacy')}>นโยบายส่วนตัว</Text>
            {' และ '}
            <Text style={{ color: colors.primary, textDecorationLine: 'underline' }} onPress={() => router.push('/info/terms')}>ข้อตกลงในการใช้บริการ</Text>
          </Text>
        </Check>

        <Button title="สั่งซื้อและไปหน้าชำระเงิน" loading={submitting} disabled={couponBusy} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Check({ on, onPress, children }: { on: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={[styles.row, { gap: 10 }]}>
      <Icon name={on ? 'checkSquare' : 'square'} size={22} color={colors.primary} />
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

function Option({ active, label, note, right, onPress }: { active: boolean; label: string; note: string; right?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      style={[
        styles.row,
        { gap: 10, padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 8, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primarySoft : colors.card },
      ]}
    >
      <Icon name={active ? 'radioOn' : 'radioOff'} size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '600' }}>{label}</Text>
        <Text style={[styles.muted, { lineHeight: 20 }]}>{note}</Text>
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
