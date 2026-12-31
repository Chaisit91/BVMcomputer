import { useEffect, useState } from 'react';
import { FlatList, TextInput, View } from 'react-native';
import { ProductCard } from '../../components/ProductCard';
import { colors, Empty, ErrorState, Loading, styles } from '../../components/ui';
import { api } from '../../lib/api';
import type { ProductSummary } from '../../lib/types';

export default function SearchScreen() {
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
      <View style={{ padding: 12 }}>
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="พิมพ์ชื่อสินค้า รุ่น หรือยี่ห้อ"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          style={styles.input}
          clearButtonMode="while-editing"
        />
      </View>
      {loading && !results ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} />
      ) : results === null ? (
        <Empty message="พิมพ์คำที่ต้องการค้นหา" />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(p) => `${p.categorySlug}-${p.id}`}
          numColumns={2}
          contentContainerStyle={{ padding: 12, paddingTop: 0, gap: 12 }}
          columnWrapperStyle={{ gap: 12 }}
          keyboardDismissMode="on-drag"
          ListEmptyComponent={<Empty message="ไม่พบสินค้าที่ตรงกับคำค้นหา" />}
          renderItem={({ item }) => <ProductCard product={item} category={item.categorySlug ?? ''} />}
        />
      )}
    </View>
  );
}
