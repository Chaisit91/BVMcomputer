import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { CATEGORY_ICONS } from '../../../components/categoryIcons';
import { ProductCard } from '../../../components/ProductCard';
import { colors, Empty, ErrorState, Loading, styles, useLoad } from '../../../components/ui';
import { api } from '../../../lib/api';
import { CATEGORY_INFO } from '../../../lib/catalog';

type Sort = 'popular' | 'low' | 'high';
const SORTS: { id: Sort; label: string }[] = [
  { id: 'popular', label: 'ยอดนิยม' },
  { id: 'low', label: 'ราคาต่ำ-สูง' },
  { id: 'high', label: 'ราคาสูง-ต่ำ' },
];

export default function CategoryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const info = CATEGORY_INFO[slug];
  const [sort, setSort] = useState<Sort>('popular');
  const [brand, setBrand] = useState<string | null>(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [query, setQuery] = useState('');
  const { data, error, loading, reload } = useLoad(() => api.products(slug), [slug]);

  // Brand names come with stray spaces from the imported data — compare them trimmed.
  const brandOf = (b: string | undefined) => (b ?? '').trim();
  const brands = useMemo(() => [...new Set((data ?? []).map((p) => brandOf(p.brand)).filter(Boolean))].sort(), [data]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = (data ?? []).filter(
      (p) => (!brand || brandOf(p.brand) === brand) && (!inStockOnly || p.inStock) && (!q || p.name.toLowerCase().includes(q)),
    );
    return rows.sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      if (sort === 'low') return a.price - b.price;
      if (sort === 'high') return b.price - a.price;
      return (b.soldCount ?? 0) - (a.soldCount ?? 0);
    });
  }, [data, brand, sort, query, inStockOnly]);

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
        <Ionicons
          name={CATEGORY_ICONS[slug] ?? 'pricetag-outline'}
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

      <View style={[styles.row, { gap: 8, height: 42, borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, backgroundColor: '#fff' }]}>
        <Ionicons name="search" size={16} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={`ค้นหาใน${info?.title ?? 'หมวดนี้'}`}
          placeholderTextColor={colors.muted}
          style={{ flex: 1, fontSize: 15, color: colors.text }}
          clearButtonMode="while-editing"
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {SORTS.map((s) => (
          <Chip key={s.id} label={s.label} active={sort === s.id} onPress={() => setSort(s.id)} />
        ))}
        <Chip label="มีในสต็อก" active={inStockOnly} onPress={() => setInStockOnly((v) => !v)} />
      </ScrollView>

      {brands.length > 1 ? (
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
        <Loading />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(p) => p.id}
          numColumns={2}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          columnWrapperStyle={{ gap: 12 }}
          onRefresh={reload}
          refreshing={loading}
          keyboardDismissMode="on-drag"
          ListHeaderComponent={header}
          ListEmptyComponent={<Empty message="ไม่พบสินค้า" />}
          renderItem={({ item }) => <ProductCard product={item} category={slug} />}
        />
      )}
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? colors.primary : colors.border,
        backgroundColor: active ? colors.primary : colors.card,
      }}
    >
      <Text style={{ color: active ? '#fff' : colors.text, fontSize: 13, fontWeight: active ? '600' : '400' }}>{label}</Text>
    </Pressable>
  );
}
