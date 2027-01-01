import { router, useLocalSearchParams } from 'expo-router';
import { Alert, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear } from '../../../../components/motion';
import { ProductInfo } from '../../../../components/ProductInfo';
import { WishButton } from '../../../../components/WishButton';
import { Button, colors, ErrorState, Loading, styles, useLoad } from '../../../../components/ui';
import { api } from '../../../../lib/api';
import { useAuth } from '../../../../state/auth';
import { useCart } from '../../../../state/cart';

export default function ProductScreen() {
  const { category, id } = useLocalSearchParams<{ category: string; id: string }>();
  const insets = useSafeAreaInsets();
  const cart = useCart();
  const { user } = useAuth();
  const { data: product, error, loading, reload } = useLoad(() => api.product(category, id), [category, id]);

  if (loading && !product) return <Loading kind="detail" />;
  if (error || !product) return <ErrorState message={error ?? 'ไม่พบสินค้า'} onRetry={reload} />;

  const inCart = cart.items.find((i) => i.productId === product.id)?.quantity ?? 0;
  const line = { productId: product.id, category, name: product.name, price: product.price, imageUrl: product.imageUrl };
  const addToCart = () => {
    cart.add(line);
    Alert.alert('เพิ่มลงตะกร้าแล้ว', product.name);
  };
  /** Orders just this product, as on the web; what's in the cart stays there. */
  const buyNow = () => {
    if (!user) return router.push('/login');
    cart.setBuyNow({ ...line, quantity: 1 });
    router.push('/checkout?buyNow=1');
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
        <WishButton category={category} productId={product.id} size={46} />
        <Button title="เพิ่มลงตะกร้า" variant="outline" style={{ flex: 1 }} disabled={!product.inStock} onPress={addToCart} />
        <Button title="ซื้อเลย" style={{ flex: 1 }} disabled={!product.inStock} onPress={buyNow} />
      </View>
    </Appear>
  );
}
