import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, View } from 'react-native';
import { Pressable } from '../../components/motion';
import { Icon } from '../../components/Icon';
import { Button, colors, Empty, styles } from '../../components/ui';
import { formatBaht } from '../../lib/format';
import { useAuth } from '../../state/auth';
import { isUnavailable, useCart } from '../../state/cart';
import { Text } from '../../components/text';

export default function CartScreen() {
  const cart = useCart();
  const { user } = useAuth();
  const { refresh } = cart;
  useFocusEffect(useCallback(() => void refresh(), [refresh]));
  const buyable = cart.items.filter((i) => !isUnavailable(i));
  const allSelected = buyable.length > 0 && cart.selected.length === buyable.length;
  const pieces = cart.selected.reduce((n, i) => n + i.quantity, 0);

  if (cart.items.length === 0) {
    return (
      <Empty message="ยังไม่มีสินค้าในตะกร้า">
        <Button title="เลือกซื้อสินค้า" onPress={() => router.push('/categories')} />
      </Empty>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={cart.items}
        keyExtractor={(i) => i.productId}
        contentContainerStyle={{ padding: 12, gap: 12 }}
        ListHeaderComponent={
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: allSelected }} disabled={!buyable.length} onPress={() => cart.setSelected(!allSelected)} style={[styles.row, { gap: 10, paddingHorizontal: 12, paddingVertical: 4 }]}>
            <Icon name={allSelected ? 'checkSquare' : 'square'} size={22} color={colors.primary} />
            <Text style={{ color: colors.text, fontWeight: '600' }}>เลือกทั้งหมด</Text>
          </Pressable>
        }
        renderItem={({ item }) => {
          const gone = isUnavailable(item);
          const ticked = !gone && !item.unselected;
          return (
          <View style={[styles.card, styles.row, { gap: 10, padding: 12, alignItems: 'flex-start' }]}>
            <Pressable accessibilityRole="checkbox" accessibilityLabel={`เลือก ${item.name}`} accessibilityState={{ checked: ticked, disabled: gone }} disabled={gone} hitSlop={8} onPress={() => cart.setSelected(!ticked, item.productId)} style={{ paddingTop: 24, opacity: gone ? 0.35 : 1 }}>
              <Icon name={ticked ? 'checkSquare' : 'square'} size={22} color={colors.primary} />
            </Pressable>
            <Pressable style={{ opacity: gone ? 0.5 : 1 }} onPress={() => router.push(`/product/${item.category}/${item.productId}`)}>
              <Image
                source={item.imageUrl ? { uri: item.imageUrl } : null}
                style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: colors.bg }}
                contentFit="contain" transition={250}
              />
            </Pressable>
            <View style={{ flex: 1, gap: 6 }}>
              <Text numberOfLines={2} style={{ color: colors.text, fontSize: 14 }}>
                {item.name}
              </Text>
              <Text style={styles.price}>{formatBaht(item.price)}</Text>
              {item.notice ? <Text style={{ fontSize: 12, lineHeight: 18, color: gone ? colors.danger : colors.warning }}>{item.notice}</Text> : null}
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <View style={[styles.row, { gap: 4 }]}>
                  <QtyButton icon="minus" disabled={gone || item.quantity <= 1} onPress={() => cart.setQuantity(item.productId, item.quantity - 1)} />
                  <Text style={{ minWidth: 28, textAlign: 'center', fontSize: 16 }}>{item.quantity}</Text>
                  <QtyButton icon="plus" disabled={gone || (item.stock !== undefined && item.quantity >= item.stock)} onPress={() => cart.setQuantity(item.productId, item.quantity + 1)} />
                </View>
                <Pressable hitSlop={8} onPress={() => cart.remove(item.productId)}>
                  <Icon name="trash-2" size={20} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          </View>
          );
        }}
      />
      <View style={{ padding: 16, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.card, gap: 12 }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text style={{ fontSize: 16, color: colors.text }}>รวมที่เลือก {pieces} ชิ้น</Text>
          <Text style={[styles.price, { fontSize: 20 }]}>{formatBaht(cart.subtotal)}</Text>
        </View>
        <Button
          title={user ? 'ดำเนินการสั่งซื้อ' : 'เข้าสู่ระบบเพื่อสั่งซื้อ'}
          disabled={!cart.selected.length}
          onPress={() => router.push(user ? '/checkout' : '/login')}
        />
      </View>
    </View>
  );
}

function QtyButton({ icon, onPress, disabled }: { icon: 'plus' | 'minus'; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={{
        width: 30,
        height: 30,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Icon name={icon} size={16} color={colors.text} />
    </Pressable>
  );
}
