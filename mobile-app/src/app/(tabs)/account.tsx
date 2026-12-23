import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { Button, colors, Empty, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import { formatBaht, formatDate, ORDER_STATUS_LABEL } from '../../lib/format';
import { useAuth } from '../../state/auth';

export default function AccountScreen() {
  const { user, ready, logout } = useAuth();

  if (!ready) return <Loading />;
  if (!user) {
    return (
      <Empty message="เข้าสู่ระบบเพื่อดูคำสั่งซื้อและชำระเงิน">
        <View style={{ gap: 12, alignSelf: 'stretch' }}>
          <Button title="เข้าสู่ระบบ" onPress={() => router.push('/login')} />
          <Button title="สมัครสมาชิก" variant="outline" onPress={() => router.push('/register')} />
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
        <Ionicons name="person-circle" size={48} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.h2}>{user.name || 'สมาชิก'}</Text>
          <Text style={styles.muted}>{user.email}</Text>
        </View>
        <Pressable hitSlop={8} onPress={confirmLogout}>
          <Ionicons name="log-out-outline" size={24} color={colors.danger} />
        </Pressable>
      </View>
      <Text style={[styles.h2, { marginHorizontal: 12, marginBottom: 8 }]}>คำสั่งซื้อของฉัน</Text>
      <OrderList />
    </View>
  );
}

function OrderList() {
  const { data, error, loading, reload } = useLoad(() => api.orders(), []);
  // Refresh when coming back from checkout or a payment page.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => reload(), []));

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(o) => o.id}
      contentContainerStyle={{ padding: 12, paddingTop: 0, gap: 10 }}
      onRefresh={reload}
      refreshing={loading}
      ListEmptyComponent={<Empty message="ยังไม่มีคำสั่งซื้อ" />}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push(`/orders/${item.id}`)} style={({ pressed }) => [styles.card, { gap: 6, opacity: pressed ? 0.85 : 1 }]}>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <Text style={{ fontWeight: '600', color: colors.text }}>{item.orderNumber}</Text>
            <Text style={{ color: item.status === 'cancelled' ? colors.danger : colors.primary }}>
              {ORDER_STATUS_LABEL[item.status] ?? item.status}
            </Text>
          </View>
          <Text numberOfLines={1} style={styles.muted}>
            {item.items.map((i) => i.name).join(', ')}
          </Text>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <Text style={styles.muted}>{formatDate(item.placedAt)}</Text>
            <Text style={styles.price}>{formatBaht(item.total)}</Text>
          </View>
        </Pressable>
      )}
    />
  );
}
