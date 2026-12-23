import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { FlatList, Pressable, Text, View } from 'react-native';
import { CATEGORY_ICONS } from '../../components/categoryIcons';
import { colors, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import { CATEGORY_INFO } from '../../lib/catalog';

export default function CategoriesScreen() {
  const { data, error, loading, reload } = useLoad(() => api.categories(), []);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <FlatList
      style={styles.screen}
      data={data ?? []}
      keyExtractor={(c) => c.slug}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => router.push(`/category/${item.slug}`)}
          style={({ pressed }) => [styles.card, styles.row, { gap: 14, paddingVertical: 14, opacity: pressed ? 0.85 : 1 }]}
        >
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={CATEGORY_ICONS[item.slug] ?? 'pricetag-outline'} size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{item.name}</Text>
            {CATEGORY_INFO[item.slug] ? (
              <Text style={[styles.muted, { fontSize: 12 }]}>{CATEGORY_INFO[item.slug].subtitle}</Text>
            ) : null}
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      )}
    />
  );
}
