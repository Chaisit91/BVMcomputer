import { router, useLocalSearchParams } from 'expo-router';
import { Alert, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear } from '../../../components/motion';
import { ProductInfo } from '../../../components/ProductInfo';
import { Button, colors, ErrorState, Loading, styles, useLoad } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useCart } from '../../../state/cart';

export default function ProductScreen() {
  const { category, id } = useLocalSearchParams<{ category: string; id: string }>();
  const insets = useSafeAreaInsets();
  const cart = useCart();
  const { data: product, error, loading, reload } = useLoad(() => api.product(category, id), [category, id]);

  if (loading && !product) return <Loading kind="detail" />;
  if (error || !product) return <ErrorState message={error ?? 'ไม่พบสินค้า'} onRetry={reload} />;

  const inCart = cart.items.find((i) => i.productId === product.id)?.quantity ?? 0;
  const addToCart = (goToCart: boolean) => {
    cart.add({ productId: product.id, category, name: product.name, price: product.price, imageUrl: product.imageUrl });
    if (goToCart) router.push('/cart');
    else Alert.alert('เพิ่มลงตะกร้าแล้ว', product.name);
  };

  return (
    <Appear style={styles.screen}>
      <ProductInfo product={product} category={category} inCart={inCart} />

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
    </Appear>
  );
}
