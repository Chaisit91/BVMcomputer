import { Stack, useLocalSearchParams } from 'expo-router';
import { FlatList } from 'react-native';
import { Appear } from '../../components/motion';
import { DealCard, useElapsedSeconds } from '../../components/DealCard';
import { GRID_GAP, GRID_PADDING, useGrid } from '../../components/grid';
import { ProductCard } from '../../components/ProductCard';
import { Empty, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import type { ProductSummary, SpecialDeal } from '../../lib/types';

/** "ดูทั้งหมด" of the homepage rows. */
const LISTS: Record<string, { title: string; load: () => Promise<ProductSummary[]> }> = {
  popular: { title: 'สินค้ายอดนิยม', load: api.popular },
  'new-arrivals': { title: 'สินค้ามาใหม่', load: api.newArrivals },
  'best-sellers': { title: 'สินค้าขายดี', load: api.bestSellers },
};

type Row = { deal: SpecialDeal } | { product: ProductSummary };

export default function ListScreen() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  const list = LISTS[kind];
  const { columns, cardWidth } = useGrid();
  const { data, error, loading, reload } = useLoad<Row[]>(async () => {
    if (kind === 'deals') return (await api.specialDeals()).map((deal) => ({ deal }));
    return list ? (await list.load()).map((product) => ({ product })) : [];
  }, [kind]);
  const elapsed = useElapsedSeconds(data);

  return (
    <>
      <Stack.Screen options={{ title: kind === 'deals' ? 'Special deals' : (list?.title ?? 'สินค้า') }} />
      {!data ? (
        loading ? <Loading kind="grid" columns={columns} /> : <ErrorState message={error ?? 'โหลดไม่สำเร็จ'} onRetry={reload} />
      ) : (
        <Appear style={{ flex: 1 }}>
        <FlatList
          style={styles.screen}
          data={data}
          extraData={elapsed}
          keyExtractor={(r) => ('deal' in r ? r.deal.id : r.product.id)}
          key={columns}
          numColumns={columns}
          contentContainerStyle={{ padding: GRID_PADDING, gap: GRID_GAP }}
          columnWrapperStyle={{ gap: GRID_GAP }}
          onRefresh={reload}
          refreshing={loading}
          ListEmptyComponent={<Empty message="ยังไม่มีสินค้าในรายการนี้" />}
          renderItem={({ item }) =>
            'deal' in item ? (
              <DealCard deal={item.deal} elapsed={elapsed} width={cardWidth} />
            ) : (
              <ProductCard product={item.product} category={item.product.categorySlug ?? ''} showSold={kind === 'best-sellers'} width={cardWidth} />
            )
          }
        />
        </Appear>
      )}
    </>
  );
}
