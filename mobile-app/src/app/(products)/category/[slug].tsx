import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { Appear } from '../../../components/motion';
import { CategoryIcon } from '../../../components/categoryIcons';
import { GRID_GAP, GRID_PADDING, useGrid } from '../../../components/grid';
import { ProductCard } from '../../../components/ProductCard';
import { SearchBar } from '../../../components/SearchBar';
import { colors, Empty, ErrorState, Loading, styles, useLoad } from '../../../components/ui';
import { Chip, FilterChips } from '../../../components/select';
import { applyBrowse, buildFilterDefs, emptyBrowseState, matchesSearch, type BrowseState } from '../../../lib/buildFilters';
import type { AdvisorSlot } from '../../../lib/types';
import { api } from '../../../lib/api';
import { CATEGORY_INFO } from '../../../lib/catalog';
import { Text } from '../../../components/text';

type Sort = 'popular' | 'low' | 'high';
const SORTS: { id: Sort; label: string }[] = [
  { id: 'popular', label: 'ยอดนิยม' },
  { id: 'low', label: 'ราคาต่ำ-สูง' },
  { id: 'high', label: 'ราคาสูง-ต่ำ' },
];

/** The spec filters a category shares with the PC builder; the rest have brands only. */
const slotOf = (slug: string): AdvisorSlot | null => (slug === 'air-cooler' || slug === 'liquid-cooler' ? 'cooling' : slug in buildFilterDefs ? (slug as AdvisorSlot) : null);

export default function CategoryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const info = CATEGORY_INFO[slug];
  const { columns, cardWidth } = useGrid();
  const [sort, setSort] = useState<Sort>('popular');
  const [brand, setBrand] = useState<string | null>(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [browse, setBrowse] = useState<BrowseState>(emptyBrowseState);
  const slot = slotOf(slug);
  const { data, error, loading, reload } = useLoad(() => api.products(slug), [slug]);

  // Brand names come with stray spaces from the imported data — compare them trimmed.
  const brandOf = (b: string | undefined) => (b ?? '').trim();
  const brands = useMemo(() => [...new Set((data ?? []).map((p) => brandOf(p.brand)).filter(Boolean))].sort(), [data]);
  const list = useMemo(() => {
    const found = slot
      ? applyBrowse(data ?? [], buildFilterDefs[slot], { ...browse, query })
      : (data ?? []).filter((p) => (!brand || brandOf(p.brand) === brand) && matchesSearch(`${p.name} ${p.brand}`, query));
    const rows = found.filter((p) => !inStockOnly || p.inStock);
    return rows.sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      if (sort === 'low') return a.price - b.price;
      if (sort === 'high') return b.price - a.price;
      return (b.soldCount ?? 0) - (a.soldCount ?? 0);
    });
  }, [data, brand, sort, query, inStockOnly, slot, browse]);

  const header = (
    <View style={{ gap: 14, marginBottom: 4 }}>
      {/* Category banner, as on the storefront: ink → brand red, tag, title, tagline, description. */}
      <LinearGradient
        colors={[colors.ink, '#1c2742', colors.primaryDark]}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 16, padding: 18, overflow: 'hidden' }}
      >
        <CategoryIcon
          slug={slug}
          size={110}
          color="rgba(255,255,255,0.12)"
          style={{ position: 'absolute', right: -6, bottom: -10 }}
        />
        <View style={{ alignSelf: 'flex-start', backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 }}>{info?.tag ?? slug.toUpperCase()}</Text>
        </View>
        <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 8 }}>{info?.title ?? 'สินค้า'}</Text>
        {info ? (
          <>
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 1, marginTop: 2 }}>{info.subtitle.toUpperCase()}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13, lineHeight: 20, marginTop: 8, maxWidth: '88%' }}>{info.description}</Text>
          </>
        ) : null}
      </LinearGradient>

      <SearchBar value={query} onChangeText={setQuery} placeholder={`ค้นหาใน${info?.title ?? 'หมวดนี้'}`} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {SORTS.map((s) => (
          <Chip key={s.id} label={s.label} active={sort === s.id} onPress={() => setSort(s.id)} />
        ))}
        <Chip label="มีในสต็อก" active={inStockOnly} onPress={() => setInStockOnly((v) => !v)} />
      </ScrollView>

      {slot ? (
        <FilterChips slot={slot} products={data ?? []} state={browse} onChange={setBrowse} />
      ) : brands.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {[null, ...brands].map((b) => (
            <Chip key={b ?? 'all'} label={b ?? 'ทุกแบรนด์'} active={brand === b} onPress={() => setBrand(b)} />
          ))}
        </ScrollView>
      ) : null}

      <Text style={styles.muted}>จำนวน {list.length} รายการ</Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: info?.title ?? 'สินค้า' }} />
      {loading && !data ? (
        <Loading kind="grid" columns={columns} />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <Appear style={{ flex: 1 }}>
        <FlatList
          data={list}
          keyExtractor={(p) => p.id}
          key={columns}
          numColumns={columns}
          contentContainerStyle={{ padding: GRID_PADDING, gap: GRID_GAP }}
          keyboardShouldPersistTaps="handled"
          columnWrapperStyle={{ gap: GRID_GAP }}
          onRefresh={reload}
          refreshing={loading}
          keyboardDismissMode="on-drag"
          ListHeaderComponent={header}
          ListEmptyComponent={<Empty message="ไม่พบสินค้า" />}
          renderItem={({ item }) => <ProductCard product={item} category={slug} width={cardWidth} />}
        />
        </Appear>
      )}
    </View>
  );
}
