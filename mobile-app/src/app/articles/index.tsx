import { FlatList } from 'react-native';
import { Appear } from '../../components/motion';
import { ArticleCard } from '../../components/ArticleCard';
import { Empty, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';

export default function ArticlesScreen() {
  const { data, error, loading, reload } = useLoad(() => api.articles(), []);
  if (!data) return loading ? <Loading kind="article" /> : <ErrorState message={error ?? 'โหลดไม่สำเร็จ'} onRetry={reload} />;
  return (
    <Appear style={{ flex: 1 }}>
    <FlatList
      style={styles.screen}
      data={data}
      keyExtractor={(a) => a.id}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      onRefresh={reload}
      refreshing={loading}
      ListEmptyComponent={<Empty message="ยังไม่มีบทความ" />}
      renderItem={({ item }) => <ArticleCard article={item} />}
    />
    </Appear>
  );
}
