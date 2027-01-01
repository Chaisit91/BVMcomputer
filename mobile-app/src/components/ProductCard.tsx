import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import { Pressable } from './motion';
import { Icon } from './Icon';
import { cardSpec } from '../lib/catalog';
import { formatBaht } from '../lib/format';
import type { ProductSummary } from '../lib/types';
import { useCart } from '../state/cart';
import { colors, styles } from './ui';
import { Text } from './text';
import { WishButton } from './WishButton';

/**
 * Same card as the storefront's category grid: picture on white, two-line name,
 * a grey spec line, red price and a small red cart button.
 * Give `width` in horizontal rows; leave it out in a grid and the card takes an equal share of its row.
 */
export function ProductCard({ product, category, width, showSold }: { product: ProductSummary; category: string; width?: number; /** Show units sold in place of the spec line (สินค้าขายดี). */ showSold?: boolean }) {
  const cart = useCart();
  const inStock = product.inStock !== false;
  const spec = product.soldCount && showSold ? `ขายแล้ว ${product.soldCount.toLocaleString('th-TH')} ชิ้น` : cardSpec(category, product);

  const addToCart = () => {
    cart.add({ productId: product.id, category, name: product.name, price: product.price, imageUrl: product.imageUrl });
    Alert.alert('เพิ่มลงตะกร้าแล้ว', product.name);
  };

  return (
    <Pressable
      onPress={() => router.push(`/product/${category}/${product.id}`)}
      style={({ pressed }) => [styles.card, width ? { width } : { flex: 1, maxWidth: '50%' }, { padding: 0, overflow: 'hidden', opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={{ padding: 10, backgroundColor: '#fff' }}>
        <Image
          source={product.imageUrl ? { uri: product.imageUrl } : null}
          style={{ width: '100%', aspectRatio: 1 }}
          contentFit="contain"
          transition={250}
        />
        {!inStock ? (
          <View style={{ position: 'absolute', top: 10, left: 10, backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '600' }}>สินค้าหมด</Text>
          </View>
        ) : null}
        <View style={{ position: 'absolute', top: 8, right: 8 }}>
          <WishButton category={category} productId={product.id} />
        </View>
      </View>
      <View style={{ paddingHorizontal: 10, paddingBottom: 10, gap: 4, borderTopWidth: 1, borderColor: '#f1f5f9', paddingTop: 8 }}>
        <Text numberOfLines={2} style={{ fontSize: 13, fontWeight: '600', color: colors.text, minHeight: 36, lineHeight: 18 }}>
          {product.name}
        </Text>
        <Text numberOfLines={1} style={{ fontSize: 11, color: colors.muted, minHeight: 15 }}>
          {spec}
        </Text>
        <View style={[styles.row, { justifyContent: 'space-between', marginTop: 4 }]}>
          <View style={{ flexShrink: 1 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.price, { fontSize: 15 }]}>{formatBaht(product.price)}</Text>
            {product.originalPrice && product.originalPrice > product.price ? (
              <Text style={{ fontSize: 11, color: colors.muted, textDecorationLine: 'line-through' }}>{formatBaht(product.originalPrice)}</Text>
            ) : null}
          </View>
          <Pressable
            accessibilityLabel="เพิ่มลงตะกร้า"
            disabled={!inStock}
            onPress={addToCart}
            hitSlop={6}
            style={({ pressed }) => ({
              width: 30,
              height: 30,
              borderRadius: 8,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: !inStock ? 0.35 : pressed ? 0.8 : 1,
            })}
          >
            <Icon name="shopping-cart" size={16} color="#fff" />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}
