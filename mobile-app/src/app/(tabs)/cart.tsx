import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Button, colors, Empty, styles } from '../../components/ui';
import { formatBaht } from '../../lib/format';
import { useAuth } from '../../state/auth';
import { useCart } from '../../state/cart';

export default function CartScreen() {
  const cart = useCart();
  const { user } = useAuth();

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
        renderItem={({ item }) => (
          <View style={[styles.card, styles.row, { gap: 12, padding: 12, alignItems: 'flex-start' }]}>
            <Pressable onPress={() => router.push(`/product/${item.category}/${item.productId}`)}>
              <Image
                source={item.imageUrl ? { uri: item.imageUrl } : null}
                style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: colors.bg }}
                contentFit="contain"
              />
            </Pressable>
            <View style={{ flex: 1, gap: 6 }}>
              <Text numberOfLines={2} style={{ color: colors.text, fontSize: 14 }}>
                {item.name}
              </Text>
              <Text style={styles.price}>{formatBaht(item.price)}</Text>
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <View style={[styles.row, { gap: 4 }]}>
                  <QtyButton icon="remove" disabled={item.quantity <= 1} onPress={() => cart.setQuantity(item.productId, item.quantity - 1)} />
                  <Text style={{ minWidth: 28, textAlign: 'center', fontSize: 16 }}>{item.quantity}</Text>
                  <QtyButton icon="add" onPress={() => cart.setQuantity(item.productId, item.quantity + 1)} />
                </View>
                <Pressable hitSlop={8} onPress={() => cart.remove(item.productId)}>
                  <Ionicons name="trash-outline" size={20} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          </View>
        )}
      />
      <View style={{ padding: 16, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.card, gap: 12 }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text style={{ fontSize: 16, color: colors.text }}>รวม {cart.count} ชิ้น</Text>
          <Text style={[styles.price, { fontSize: 20 }]}>{formatBaht(cart.subtotal)}</Text>
        </View>
        <Button
          title={user ? 'ดำเนินการสั่งซื้อ' : 'เข้าสู่ระบบเพื่อสั่งซื้อ'}
          onPress={() => router.push(user ? '/checkout' : '/login')}
        />
      </View>
    </View>
  );
}

function QtyButton({ icon, onPress, disabled }: { icon: 'add' | 'remove'; onPress: () => void; disabled?: boolean }) {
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
      <Ionicons name={icon} size={16} color={colors.text} />
    </Pressable>
  );
}
