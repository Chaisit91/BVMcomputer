import { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Appear } from '../../components/motion';
import { GRID_GAP, GRID_PADDING, useGrid } from '../../components/grid';
import { ProductCard } from '../../components/ProductCard';
import { SearchBar } from '../../components/SearchBar';
import { Empty, ErrorState, Loading, styles } from '../../components/ui';
import { api } from '../../lib/api';
import type { ProductSummary } from '../../lib/types';

export default function SearchScreen() {
  const { columns, cardWidth } = useGrid();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProductSummary[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search 400 ms after the last keystroke.
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults(null);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      api
        .search(q)
        .then((r) => alive && setResults(r))
        .catch((e: Error) => alive && setError(e.message))
        .finally(() => alive && setLoading(false));
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <View style={styles.screen}>
      <View style={{ paddingHorizontal: GRID_PADDING, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#f1f5f9' }}>
        <SearchBar autoFocus value={query} onChangeText={setQuery} placeholder="ชื่อสินค้า รุ่น หรือยี่ห้อ" />
      </View>
      {loading && !results ? (
        <Loading kind="grid" columns={columns} />
      ) : error ? (
        <ErrorState message={error} />
      ) : results === null ? (
        <Empty message="พิมพ์คำที่ต้องการค้นหา" />
      ) : (
        <Appear style={{ flex: 1 }}>
        <FlatList
          data={results}
          keyExtractor={(p) => `${p.categorySlug}-${p.id}`}
          key={columns}
          numColumns={columns}
          contentContainerStyle={{ padding: GRID_PADDING, gap: GRID_GAP }}
          keyboardShouldPersistTaps="handled"
          columnWrapperStyle={{ gap: GRID_GAP }}
          keyboardDismissMode="on-drag"
          ListEmptyComponent={<Empty message="ไม่พบสินค้าที่ตรงกับคำค้นหา" />}
          renderItem={({ item }) => <ProductCard product={item} category={item.categorySlug ?? ''} width={cardWidth} />}
        />
        </Appear>
      )}
    </View>
  );
}
