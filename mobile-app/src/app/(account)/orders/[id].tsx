import { Image } from 'expo-image';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Appear } from '../../../components/motion';
import { Icon } from '../../../components/Icon';
import { CancelLink, OrderBadge } from '../../../components/order';
import { Button, Card, colors, ErrorState, Loading, styles, useLoad } from '../../../components/ui';
import { api } from '../../../lib/api';
import { formatBaht, formatDate, formatDateTime, PAYMENT_STATUS_LABEL } from '../../../lib/format';
import { awaitsPayment, canCancelOrder, TRACKING_STEPS } from '../../../lib/orders';
import type { OrderDetail } from '../../../lib/types';
import { useAuth } from '../../../state/auth';
import { Text } from '../../../components/text';

const PAYMENT_LABEL: Record<string, string> = { qr: 'QR พร้อมเพย์', bank: 'โอนเงิน', cod: 'เก็บเงินปลายทาง', card: 'บัตรเครดิต' };

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { data: order, error, loading, reload } = useLoad(() => api.order(id), [id]);

  if (!user) return <Redirect href="/login" />;
  if (loading && !order) return <Loading kind="rows" />;
  if (error || !order) return <ErrorState message={error ?? 'ไม่พบคำสั่งซื้อ'} onRetry={reload} />;

  const payDue = awaitsPayment(order);

  return (
    <Appear style={{ flex: 1 }}>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: 16, gap: 16 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
    >
      {payDue ? (
        <Card style={{ backgroundColor: colors.warningSoft, gap: 10 }}>
          <Text style={{ color: colors.warning, fontWeight: '600' }}>{order.slipSent ? 'ส่งสลิปแล้ว รอร้านตรวจสอบ' : 'คำสั่งซื้อนี้ยังรอการชำระเงิน'}</Text>
          <Button title={order.slipSent ? 'ดูสลิป' : 'ชำระเงินด้วย QR / แนบสลิป'} onPress={() => router.push(`/payment/${order.id}`)} />
        </Card>
      ) : null}

      <Card style={{ gap: 6 }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text style={styles.h2}>{order.orderNumber}</Text>
          <OrderBadge order={order} />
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

      {order.status !== 'cancelled' ? <Tracking order={order} /> : null}
      {order.shippingNote ? (
        <Card style={{ backgroundColor: colors.warningSoft, gap: 4 }}>
          <Text style={{ color: '#92400e', fontWeight: '600' }}>หมายเหตุการจัดส่งจากทีมงาน</Text>
          <Text style={{ color: '#92400e' }}>{order.shippingNote}</Text>
        </Card>
      ) : null}

      <Card style={{ gap: 12 }}>
        <Text style={styles.h2}>รายการสินค้า</Text>
        {order.items.map((item, i) => (
          <View key={i} style={[styles.row, { gap: 12 }]}>
            <Image
              source={item.imageUrl ? { uri: item.imageUrl } : null}
              style={{ width: 56, height: 56, borderRadius: 8, backgroundColor: colors.bg }}
              contentFit="contain" transition={250}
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

      {order.trackingUpdates?.length ? (
        <Card style={{ gap: 8 }}>
          <Text style={styles.h2}>ประวัติการอัปเดตล่าสุด</Text>
          {order.shippingNote ? <Text style={{ color: colors.text }}>หมายเหตุจากร้าน: {order.shippingNote}</Text> : null}
          {order.trackingUpdates.map((u, i) => (
            <View key={i}>
              <Text style={{ color: colors.text }}>{u.description}</Text>
              <Text style={styles.muted}>
                {formatDate(u.at)}
                {u.location ? ` · ${u.location}` : ''}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {order.shippingAddress ? (
        <Card style={{ gap: 4 }}>
          <Text style={[styles.h2, { marginBottom: 4 }]}>ที่อยู่จัดส่ง</Text>
          <Text style={{ color: colors.text }}>
            {order.shippingAddress.recipientName} · {order.shippingAddress.phone}
          </Text>
          <Text style={styles.muted}>{order.shippingAddress.address}</Text>
        </Card>
      ) : null}
      {order.taxInvoice ? (
        <Card style={{ gap: 4 }}>
          <Text style={[styles.h2, { marginBottom: 4 }]}>ใบกำกับภาษี</Text>
          <Text style={{ color: colors.text, lineHeight: 21 }}>ขอใบกำกับภาษีในนาม {order.taxInvoice.name} ({order.taxInvoice.taxId})</Text>
        </Card>
      ) : null}

      {canCancelOrder(order) ? (
        <CancelLink noun="คำสั่งซื้อ" reference={order.orderNumber} warning="ยกเลิกแล้วเปลี่ยนกลับไม่ได้ หากต้องการสินค้าต้องสั่งซื้อใหม่" cancel={() => api.cancelOrder(order.id)} onDone={reload} />
      ) : null}
    </ScrollView>
    </Appear>
  );
}

/** Carrier milestones, then the carrier's own updates, newest first. */
function Tracking({ order }: { order: OrderDetail }) {
  const reached = new Map((order.trackingEvents ?? []).map((e) => [e.step, e.at]));
  const latest = TRACKING_STEPS.reduce((last, { step }, i) => (reached.has(step) ? i : last), -1);
  const updates = [...(order.trackingUpdates ?? [])].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  if (latest < 0 && updates.length === 0) return null;
  const tone = reached.has('delivered') ? colors.success : colors.primary;
  return (
    <Card style={{ gap: 14 }}>
      <Text style={styles.h2}>สถานะการจัดส่ง</Text>
      <View style={{ flexDirection: 'row' }}>
        {TRACKING_STEPS.map(({ step, label }, i) => {
          const at = reached.get(step);
          return (
            <View key={step} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              {i > 0 ? <View style={{ position: 'absolute', top: 10, left: '-50%', right: '50%', marginHorizontal: 13, height: 2, backgroundColor: i <= latest ? tone : colors.border }} /> : null}
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: i <= latest ? tone : colors.border, backgroundColor: i <= latest ? tone : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                {i <= latest ? <Icon name="check" size={13} color="#fff" /> : null}
              </View>
              <Text style={{ fontSize: 11, fontWeight: '600', color: i <= latest ? colors.text : colors.muted, textAlign: 'center' }}>{label}</Text>
              {at ? <Text style={{ fontSize: 10, color: colors.muted }}>{formatDate(at)}</Text> : null}
            </View>
          );
        })}
      </View>
      {order.estimatedDeliveryBy && !reached.has('delivered') ? <Text style={styles.muted}>คาดว่าจะได้รับ {formatDate(order.estimatedDeliveryBy)}</Text> : null}
      {updates.map((u, i) => (
        <View key={`${u.at}-${i}`} style={{ borderLeftWidth: 2, borderColor: i === 0 ? tone : colors.border, paddingLeft: 10 }}>
          <Text style={{ fontSize: 12, color: colors.muted }}>{formatDateTime(u.at)}</Text>
          <Text style={{ color: colors.text }}>{u.description}</Text>
          {u.location ? <Text style={{ fontSize: 12, color: colors.muted }}>{u.location}</Text> : null}
        </View>
      ))}
    </Card>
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
