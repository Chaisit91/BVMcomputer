import { Image } from 'expo-image';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { Button, Card, colors, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import { formatBaht, formatDate, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '../../lib/format';
import { useAuth } from '../../state/auth';

const PAYMENT_LABEL: Record<string, string> = { qr: 'QR พร้อมเพย์', bank: 'โอนเงิน', cod: 'เก็บเงินปลายทาง', card: 'บัตรเครดิต' };

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { data: order, error, loading, reload } = useLoad(() => api.order(id), [id]);

  if (!user) return <Redirect href="/login" />;
  if (loading && !order) return <Loading />;
  if (error || !order) return <ErrorState message={error ?? 'ไม่พบคำสั่งซื้อ'} onRetry={reload} />;

  const payDue =
    (order.paymentMethod === 'qr' || order.paymentMethod === 'bank') &&
    order.paymentStatus === 'pending' &&
    order.status !== 'cancelled';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: 16, gap: 16 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
    >
      {payDue ? (
        <Card style={{ backgroundColor: colors.warningSoft, gap: 10 }}>
          <Text style={{ color: colors.warning, fontWeight: '600' }}>คำสั่งซื้อนี้ยังรอการชำระเงิน</Text>
          <Button title="ชำระเงินด้วย QR / แนบสลิป" onPress={() => router.push(`/payment/${order.id}`)} />
        </Card>
      ) : null}

      <Card style={{ gap: 6 }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text style={styles.h2}>{order.orderNumber}</Text>
          <Text style={{ color: order.status === 'cancelled' ? colors.danger : colors.primary, fontWeight: '600' }}>
            {ORDER_STATUS_LABEL[order.status] ?? order.status}
          </Text>
        </View>
        <Text style={styles.muted}>สั่งซื้อเมื่อ {formatDate(order.placedAt)}</Text>
        {order.paymentMethod ? (
          <Text style={styles.muted}>
            ชำระเงิน: {PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod}
            {order.paymentStatus ? ` · ${PAYMENT_STATUS_LABEL[order.paymentStatus] ?? order.paymentStatus}` : ''}
          </Text>
        ) : null}
        {order.trackingNumber ? (
          <Text style={{ color: colors.text }}>
            เลขพัสดุ: {order.trackingNumber}
            {order.carrier ? ` (${order.carrier.name})` : ''}
          </Text>
        ) : null}
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={styles.h2}>รายการสินค้า</Text>
        {order.items.map((item, i) => (
          <View key={i} style={[styles.row, { gap: 12 }]}>
            <Image
              source={item.imageUrl ? { uri: item.imageUrl } : null}
              style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: colors.bg }}
              contentFit="contain"
            />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={2} style={{ color: colors.text }}>
                {item.name}
              </Text>
              <Text style={styles.muted}>
                {item.quantity} × {formatBaht(item.unitPrice)}
              </Text>
            </View>
          </View>
        ))}
        <View style={{ height: 1, backgroundColor: colors.border }} />
        <Row label="ค่าสินค้า" value={formatBaht(order.subtotal)} />
        <Row label="ค่าจัดส่งและค่าธรรมเนียม" value={order.shippingFee ? formatBaht(order.shippingFee) : 'ฟรี'} />
        {order.discount ? <Row label="ส่วนลด" value={`-${formatBaht(order.discount)}`} /> : null}
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text style={[styles.h2, { fontSize: 16 }]}>ยอดรวม</Text>
          <Text style={[styles.price, { fontSize: 20 }]}>{formatBaht(order.total)}</Text>
        </View>
      </Card>

      {order.shippingAddress ? (
        <Card style={{ gap: 4 }}>
          <Text style={[styles.h2, { marginBottom: 4 }]}>ที่อยู่จัดส่ง</Text>
          <Text style={{ color: colors.text }}>
            {order.shippingAddress.recipientName} · {order.shippingAddress.phone}
          </Text>
          <Text style={styles.muted}>{order.shippingAddress.address}</Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={{ color: colors.text }}>{value}</Text>
    </View>
  );
}
