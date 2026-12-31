import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, colors, ErrorState, Loading, styles, useLoad } from '../../../../components/ui';
import { api } from '../../../../lib/api';
import { CATEGORY_INFO } from '../../../../lib/catalog';
import { formatBaht } from '../../../../lib/format';
import { useCart } from '../../../../state/cart';

export default function ProductScreen() {
  const { category, id } = useLocalSearchParams<{ category: string; id: string }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cart = useCart();
  const [page, setPage] = useState(0);
  const { data: product, error, loading, reload } = useLoad(() => api.product(category, id), [category, id]);

  if (loading && !product) return <Loading />;
  if (error || !product) return <ErrorState message={error ?? 'ไม่พบสินค้า'} onRetry={reload} />;

  const images = product.imageUrls?.length ? product.imageUrls : product.imageUrl ? [product.imageUrl] : [];
  const inCart = cart.items.find((i) => i.productId === product.id)?.quantity ?? 0;
  // Red "#" tags under the price, as on the storefront's product page.
  const brand = product.brand?.trim();
  const tags = [CATEGORY_INFO[category]?.tag, brand, product.socket, product.series, product.memoryType]
    .filter((t): t is string => typeof t === 'string' && !!t.trim())
    .map((t) => t.trim())
    .filter((t, i, all) => all.indexOf(t) === i)
    .slice(0, 6);

  const addToCart = (goToCart: boolean) => {
    cart.add({ productId: product.id, category, name: product.name, price: product.price, imageUrl: product.imageUrl });
    if (goToCart) router.push('/cart');
    else Alert.alert('เพิ่มลงตะกร้าแล้ว', product.name);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={{ backgroundColor: '#fff' }}>
          <FlatList
            data={images}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(uri, i) => `${i}-${uri}`}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              <Image source={{ uri: item }} style={{ width, height: width * 0.85 }} contentFit="contain" transition={150} />
            )}
            ListEmptyComponent={<View style={{ width, height: width * 0.6, backgroundColor: colors.bg }} />}
          />
          {images.length > 1 ? (
            <View style={{ position: 'absolute', bottom: 34, alignSelf: 'center', backgroundColor: 'rgba(11,18,32,0.6)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 }}>
              <Text style={{ color: '#fff', fontSize: 12 }}>
                {page + 1} / {images.length}
              </Text>
            </View>
          ) : null}
          {images.length > 1 ? (
            <View style={[styles.row, { justifyContent: 'center', gap: 6, paddingBottom: 12 }]}>
              {images.map((_, i) => (
                <View
                  key={i}
                  style={{
                    width: i === page ? 16 : 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: i === page ? colors.primary : colors.border,
                  }}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={{ padding: 16, gap: 10, backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#f1f5f9' }}>
          <View style={[styles.row, { gap: 6, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#bbf7d0', backgroundColor: '#f0fdf4', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }]}>
            <Ionicons name="shield-checkmark-outline" size={12} color={colors.success} />
            <Text style={{ color: colors.success, fontSize: 11 }}>ประกันศูนย์ไทย</Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text, lineHeight: 28 }}>{product.name}</Text>
          {brand ? (
            <Text style={styles.muted}>
              แบรนด์: <Text style={{ color: colors.text, fontWeight: '600' }}>{brand}</Text>
              {product.soldCount ? `   |   ขายแล้ว ${product.soldCount} ชิ้น` : ''}
            </Text>
          ) : null}
          <Text style={[styles.price, { fontSize: 28, fontWeight: '800' }]}>{formatBaht(product.price)}</Text>
          <View style={[styles.row, { gap: 6 }]}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: product.inStock ? colors.success : colors.danger }} />
            <Text style={{ color: product.inStock ? colors.success : colors.danger, fontSize: 13 }}>
              {product.inStock ? 'มีสินค้าในสต็อก (พร้อมส่ง)' : 'สินค้าหมด'}
              {inCart ? `  ·  ในตะกร้า ${inCart} ชิ้น` : ''}
            </Text>
          </View>
          {tags.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              {tags.map((t) => (
                <View key={t} style={{ backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>#{t}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {product.specSheet?.length ? (
          <View style={{ paddingHorizontal: 16 }}>
            <Text style={[styles.h2, { marginTop: 16, marginBottom: 8 }]}>สเปคสินค้า</Text>
            <View style={[styles.card, { padding: 0, overflow: 'hidden' }]}>
              {product.specSheet.map((row, i) => (
                <View
                  key={`${row.label}-${i}`}
                  style={[
                    styles.row,
                    { paddingHorizontal: 12, paddingVertical: 10, alignItems: 'flex-start', gap: 12 },
                    i % 2 === 1 && { backgroundColor: colors.bg },
                  ]}
                >
                  <Text style={{ width: '38%', color: colors.muted, fontSize: 13 }}>{row.label}</Text>
                  <Text style={{ flex: 1, color: colors.text, fontSize: 13 }}>{row.value}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.row,
          {
            gap: 12,
            padding: 12,
            paddingBottom: 12 + insets.bottom,
            borderTopWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.card,
          },
        ]}
      >
        <Button title="เพิ่มลงตะกร้า" variant="outline" style={{ flex: 1 }} disabled={!product.inStock} onPress={() => addToCart(false)} />
        <Button title="ซื้อเลย" style={{ flex: 1 }} disabled={!product.inStock} onPress={() => addToCart(true)} />
      </View>
    </View>
  );
}
