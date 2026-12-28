import { router, type Href } from 'expo-router';
import { FlatList, View } from 'react-native';
import { Appear, Pressable } from '../../components/motion';
import { Icon } from '../../components/Icon';
import { CategoryIcon } from '../../components/categoryIcons';
import { colors, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import { CATEGORY_INFO } from '../../lib/catalog';
import { Text } from '../../components/text';

export default function CategoriesScreen() {
  const { data, error, loading, reload } = useLoad(() => api.categories(), []);

  if (loading && !data) return <Loading kind="rows" />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <Appear style={{ flex: 1 }}>
    <FlatList
      style={styles.screen}
      data={data ?? []}
      keyExtractor={(c) => c.slug}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 6 }}>
          <Text style={styles.h2}>บริการ</Text>
          <MenuRow title="จัดสเปคคอม" subtitle="เลือกชิ้นส่วนเอง ระบบช่วยเช็กว่าใส่ด้วยกันได้" slug="build" to="/build" />
          <MenuRow title="อัปเกรดคอม" subtitle="แนะนำชิ้นส่วนที่ควรเปลี่ยนตามงบ" slug="upgrade" to="/upgrade" />
          <Text style={[styles.h2, { marginTop: 8 }]}>หมวดหมู่สินค้า</Text>
        </View>
      }
      renderItem={({ item }) => (
        <MenuRow title={item.name} subtitle={CATEGORY_INFO[item.slug]?.subtitle} slug={item.slug} to={`/category/${item.slug}`} />
      )}
    />
    </Appear>
  );
}

function MenuRow({ title, subtitle, slug, to }: { title: string; subtitle?: string; slug: string; to: Href }) {
  return (
    <Pressable
      onPress={() => router.push(to)}
      style={({ pressed }) => [styles.card, styles.row, { gap: 14, paddingVertical: 14, opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={{ width: 40, alignItems: 'center' }}>
        <CategoryIcon slug={slug} size={34} color={colors.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>{title}</Text>
        {subtitle ? <Text style={[styles.muted, { fontSize: 12 }]}>{subtitle}</Text> : null}
      </View>
      <Icon name="chevron-right" size={18} color={colors.muted} />
    </Pressable>
  );
}
