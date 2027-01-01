import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, ScrollView, View } from 'react-native';
import { Pressable } from '../../components/motion';
import { Icon } from '../../components/Icon';
import { CancelLink, OrderBadge } from '../../components/order';
import { Button, colors, Empty, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import { formatBaht, formatDate } from '../../lib/format';
import { awaitsPayment, canCancelOrder, ORDER_TABS, statusGroup } from '../../lib/orders';
import type { OrderStatusGroup, OrderSummary, ServiceRequest } from '../../lib/types';
import { useAuth } from '../../state/auth';
import { Text } from '../../components/text';

export default function AccountScreen() {
  const { user, ready, logout } = useAuth();

  if (!ready) return <Loading />;
  if (!user) {
    return (
      <Empty message="เข้าสู่ระบบเพื่อดูคำสั่งซื้อและชำระเงิน">
        <View style={{ gap: 12, alignSelf: 'stretch' }}>
          <Button title="เข้าสู่ระบบ" onPress={() => router.push('/login')} />
          <Button title="สมัครสมาชิก" variant="outline" onPress={() => router.push('/register')} />
          <View style={{ marginHorizontal: -24 }}>
            <Shortcuts links={INFO_LINKS} />
          </View>
        </View>
      </Empty>
    );
  }

  const confirmLogout = () =>
    Alert.alert('ออกจากระบบ', 'ต้องการออกจากระบบใช่ไหม', [
      { text: 'ยกเลิก', style: 'cancel' },
      { text: 'ออกจากระบบ', style: 'destructive', onPress: () => void logout() },
    ]);

  return (
    <View style={styles.screen}>
      <View style={[styles.card, styles.row, { margin: 12, gap: 12 }]}>
        {user.avatarUrl ? (
          <Image source={{ uri: user.avatarUrl }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.bg }} contentFit="cover" transition={250} />
        ) : (
          <Icon name="personCircle" size={48} color={colors.primary} />
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.h2}>{user.name || 'สมาชิก'}</Text>
          <Text style={styles.muted}>{user.email}</Text>
        </View>
        <Pressable hitSlop={8} onPress={confirmLogout}>
          <Icon name="log-out" size={24} color={colors.danger} />
        </Pressable>
      </View>
      <Shortcuts links={[...ACCOUNT_LINKS, ...INFO_LINKS]} />
      <Text style={[styles.h2, { marginHorizontal: 12, marginVertical: 8 }]}>คำสั่งซื้อของฉัน</Text>
      <OrderList />
    </View>
  );
}

const ACCOUNT_LINKS = [
  { label: 'ข้อมูลส่วนตัว', icon: 'user', href: '/profile' },
  { label: 'ที่อยู่จัดส่ง', icon: 'map-pin', href: '/addresses' },
  { label: 'ใบกำกับภาษี', icon: 'file-text', href: '/tax-addresses' },
  { label: 'รายการโปรด', icon: 'heart', href: '/wishlist' },
  { label: 'แชทกับร้าน', icon: 'message-circle', href: '/chat' },
] as const;
const INFO_LINKS = [
  { label: 'ช่วยเหลือ', icon: 'help-circle', href: '/info/help' },
  { label: 'บริการของเรา', icon: 'tools', href: '/info/services' },
  { label: 'ข้อตกลง', icon: 'book-open', href: '/info/terms' },
  { label: 'นโยบายส่วนตัว', icon: 'shieldCheck', href: '/info/privacy' },
] as const;

function Shortcuts({ links }: { links: readonly ((typeof ACCOUNT_LINKS)[number] | (typeof INFO_LINKS)[number])[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 8, gap: 8, flexGrow: 1, justifyContent: 'center' }}>
      {links.map((l) => (
        <Pressable key={l.href} accessibilityRole="button" onPress={() => router.push(l.href)} style={{ width: 84, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border }}>
          <Icon name={l.icon} size={22} color={colors.primary} />
          <Text numberOfLines={1} style={{ fontSize: 11, color: colors.text }}>{l.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

async function loadOrders() {
  const [orders, requests] = await Promise.all([api.orders(), api.serviceRequests().catch(() => [])]);
  // A request that became an order is already in the order list, where it can be paid.
  return { orders, requests: requests.filter((r) => !r.order) };
}

function OrderList() {
  const [tab, setTab] = useState<OrderStatusGroup | 'all'>('all');
  const { data, error, loading, reload } = useLoad(loadOrders, []);
  // Refresh when coming back from checkout or a payment page.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => reload(), []));

  if (!data) return loading ? <Loading kind="rows" /> : <ErrorState message={error ?? 'โหลดไม่สำเร็จ'} onRetry={reload} />;
  const inTab = (key: OrderStatusGroup | 'all') => (key === 'all' ? data.orders : data.orders.filter((o) => statusGroup(o.status) === key));

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12, gap: 8 }}>
        {ORDER_TABS.map(({ key, label }) => (
          <Pressable
            key={key}
            onPress={() => setTab(key)}
            style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: tab === key ? colors.primary : colors.border, backgroundColor: tab === key ? colors.primary : '#fff' }}
          >
            <Text style={{ fontSize: 13, fontWeight: '600', color: tab === key ? '#fff' : colors.text }}>
              {label} ({inTab(key).length})
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <FlatList
        data={inTab(tab)}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: 12, paddingTop: 0, gap: 10 }}
        onRefresh={reload}
        refreshing={loading}
        ListEmptyComponent={tab === 'all' && data.requests.length ? undefined : <Empty message={tab === 'all' ? 'ยังไม่มีคำสั่งซื้อ' : 'ไม่มีคำสั่งซื้อในสถานะนี้'} />}
        ListFooterComponent={tab === 'all' && data.requests.length ? <Requests requests={data.requests} onChanged={reload} /> : undefined}
        renderItem={({ item }) => <OrderCard order={item} onChanged={reload} />}
      />
    </>
  );
}

function OrderCard({ order, onChanged }: { order: OrderSummary; onChanged: () => void }) {
  const [first, ...rest] = order.items;
  return (
    <Pressable onPress={() => router.push(`/orders/${order.id}`)} style={({ pressed }) => [styles.card, { gap: 10, opacity: pressed ? 0.9 : 1 }]}>
      <View style={[styles.row, { gap: 12, alignItems: 'flex-start' }]}>
        <Image source={first?.imageUrl ? { uri: first.imageUrl } : null} style={{ width: 64, height: 64, borderRadius: 10, backgroundColor: colors.bg }} contentFit="contain" transition={250} />
        <View style={{ flex: 1, gap: 2 }}>
          {order.source ? <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary }}>{order.source === 'build' ? 'แอดมินจัดสเปคให้' : 'แอดมินอัปเกรดให้'}</Text> : null}
          <Text style={{ fontWeight: '700', color: colors.text }}>#{order.orderNumber}</Text>
          <Text style={{ fontSize: 12, color: colors.muted }}>{formatDate(order.placedAt)}</Text>
          <Text numberOfLines={2} style={{ fontSize: 13, color: colors.text }}>
            {first?.name}
            {rest.length ? ` และสินค้าอื่นอีก ${rest.length} รายการ` : ''}
          </Text>
        </View>
      </View>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <OrderBadge order={order} />
        <Text style={styles.price}>{formatBaht(order.total)}</Text>
      </View>
      {awaitsPayment(order) ? (
        <Button title={order.slipSent ? 'ดูสลิป' : 'ชำระเงิน'} variant={order.slipSent ? 'outline' : 'primary'} style={{ height: 42 }} onPress={() => router.push(`/payment/${order.id}`)} />
      ) : null}
      {canCancelOrder(order) ? (
        <CancelLink noun="คำสั่งซื้อ" reference={order.orderNumber} warning="ยกเลิกแล้วเปลี่ยนกลับไม่ได้ หากต้องการสินค้าต้องสั่งซื้อใหม่" cancel={() => api.cancelOrder(order.id)} onDone={onChanged} />
      ) : null}
    </Pressable>
  );
}

const REQUEST_STATUS: Record<ServiceRequest['status'], string> = { pending: 'รอแอดมินรับเรื่อง', in_progress: 'แอดมินกำลังจัดให้', done: 'จัดเสร็จแล้ว', cancelled: 'ยกเลิกแล้ว' };

/** Builds and upgrades staff are putting together; each moves to the order list once priced. */
function Requests({ requests, onChanged }: { requests: ServiceRequest[]; onChanged: () => void }) {
  return (
    <View style={{ gap: 10, marginTop: 14 }}>
      <Text style={styles.h2}>คำขอให้แอดมินช่วยจัดสเปค/อัปเกรด</Text>
      {requests.map((r) => (
        <View key={r.id} style={[styles.card, { gap: 6 }]}>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <Text style={{ fontWeight: '700', color: colors.text }}>#{r.reference}</Text>
            <Text style={{ fontSize: 12, fontWeight: '600', color: r.status === 'cancelled' ? colors.muted : colors.warning }}>{REQUEST_STATUS[r.status]}</Text>
          </View>
          <Text style={{ fontSize: 12, color: colors.muted }}>
            {r.type === 'build' ? 'จัดสเปคคอมใหม่' : 'อัปเกรดคอม'} · {formatDate(r.createdAt)}
          </Text>
          {r.items.filter((i) => i.product).map((i) => (
            <Text key={i.slot} style={{ fontSize: 13, color: colors.text }}>{i.product?.name}</Text>
          ))}
          {r.total > 0 ? <Text style={styles.price}>{formatBaht(r.total)}</Text> : null}
          {r.status === 'pending' ? (
            <CancelLink noun="คำขอ" reference={r.reference} warning="แอดมินจะหยุดจัดให้ หากเปลี่ยนใจต้องส่งคำขอใหม่" cancel={() => api.cancelServiceRequest(r.id)} onDone={onChanged} />
          ) : null}
        </View>
      ))}
    </View>
  );
}
