import { Redirect, router } from 'expo-router';
import { FlatList } from 'react-native';
import { GRID_GAP, GRID_PADDING, useGrid } from '../../components/grid';
import { ProductCard } from '../../components/ProductCard';
import { Button, Empty, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../state/auth';
import { useWishlist } from '../../state/wishlist';

/** Saved products, newest first, with today's price and stock from the catalog. */
async function load() {
  const entries = await api.wishlist();
  const slugs = [...new Set(entries.map((e) => e.category))];
  const lists = await Promise.all(slugs.map((slug) => api.products(slug)));
  const byId = new Map(lists.flat().map((p) => [p.id, p]));
  return entries.flatMap((e) => {
    const product = byId.get(e.productId);
    return product ? [{ product, category: e.category }] : []; // no longer sold
  });
}

export default function WishlistScreen() {
  const { user, ready } = useAuth();
  const { has } = useWishlist();
  const { columns, cardWidth } = useGrid();
  const { data, error, loading, reload } = useLoad(load, [user?.id]);

  if (!ready) return <Loading kind="grid" columns={columns} />;
  if (!user) return <Redirect href="/login" />;
  if (!data) return loading ? <Loading kind="grid" columns={columns} /> : <ErrorState message={error ?? 'โหลดไม่สำเร็จ'} onRetry={reload} />;

  return (
    <FlatList
      style={styles.screen}
      // A heart tapped off takes the product away at once.
      data={data.filter((row) => has(row.product.id))}
      keyExtractor={(row) => row.product.id}
      key={columns}
      numColumns={columns}
      contentContainerStyle={{ padding: GRID_PADDING, gap: GRID_GAP, flexGrow: 1 }}
      columnWrapperStyle={{ gap: GRID_GAP }}
      onRefresh={reload}
      refreshing={loading}
      ListEmptyComponent={
        <Empty message="ยังไม่มีสินค้าที่ถูกใจ แตะรูปหัวใจที่สินค้าเพื่อเก็บไว้ที่นี่">
          <Button title="เลือกดูสินค้า" onPress={() => router.push('/categories')} />
        </Empty>
      }
      renderItem={({ item }) => <ProductCard product={item.product} category={item.category} width={cardWidth} />}
    />
  );
}
