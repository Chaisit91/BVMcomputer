import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATEGORY_ICONS } from '../../components/categoryIcons';
import { HeroBanner } from '../../components/HeroBanner';
import { Logo } from '../../components/Logo';
import { ProductCard } from '../../components/ProductCard';
import { PromoCards } from '../../components/PromoCards';
import { SectionHeader } from '../../components/Section';
import { colors, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import type { ProductSummary } from '../../lib/types';
import { useCart } from '../../state/cart';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** The ten part categories the storefront's home page lists (no PC sets). */
const HOME_CATEGORIES = ['cpu', 'motherboard', 'gpu', 'ram', 'storage', 'psu', 'case', 'air-cooler', 'liquid-cooler', 'cooling'];

/** "สินค้ายอดนิยม" rows: best sellers of these categories. */
const SHOWCASE = [
  { slug: 'gpu', title: 'การ์ดจอขายดี' },
  { slug: 'cpu', title: 'ซีพียูขายดี' },
  { slug: 'motherboard', title: 'เมนบอร์ดแนะนำ' },
];

/** The storefront's service badges (frontendweb/src/data/content/serviceBadges.ts). */
const BADGES: { icon: IconName; title: string; subtitle: string }[] = [
  { icon: 'car-outline', title: 'ส่งฟรีทั่วไทย', subtitle: 'เมื่อซื้อครบ 5,000 ขึ้นไป' },
  { icon: 'sync-outline', title: 'เปลี่ยนคืนสินค้าง่าย', subtitle: 'เปลี่ยนใหม่ภายใน 7 วัน' },
  { icon: 'timer-outline', title: 'รวดเร็วในการให้บริการ', subtitle: 'ตอบด่วน ตอบไว' },
  { icon: 'shield-checkmark-outline', title: 'ชำระเงินปลอดภัย', subtitle: 'ด้วยระบบออนไลน์' },
];

function topSellers(list: ProductSummary[]): ProductSummary[] {
  return [...list]
    .filter((p) => p.inStock)
    .sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0) || b.price - a.price)
    .slice(0, 8);
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { count } = useCart();
  const cardWidth = Math.min(180, (width - 16 * 2 - 12) / 2.15);
  // Three tiles per row of whatever width the grid really gets (measured, so a scrollbar can't push one off the row).
  const [gridWidth, setGridWidth] = useState(width - 16 * 2);
  const categoryWidth = Math.floor((gridWidth - 10 * 2) / 3);

  const categories = useLoad(() => api.categories(), []);
  const showcase = useLoad(
    () => Promise.all(SHOWCASE.map(async (s) => ({ ...s, products: topSellers(await api.products(s.slug)) }))),
    [],
  );
  const reload = () => {
    categories.reload();
    showcase.reload();
  };
  const homeCategories = (categories.data ?? []).filter((c) => HOME_CATEGORIES.includes(c.slug));

  return (
    <View style={styles.screen}>
      {/* Header: logo + cart / account, then the search bar — as the storefront's sticky top bar. */}
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: '#fff', gap: 12, borderBottomWidth: 1, borderColor: '#f1f5f9' }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Logo />
          <View style={[styles.row, { gap: 8 }]}>
            <HeaderIcon icon="cart-outline" badge={count} onPress={() => router.push('/cart')} />
            <HeaderIcon icon="person-outline" onPress={() => router.push('/account')} />
          </View>
        </View>
        <Pressable
          onPress={() => router.push('/search')}
          style={[styles.row, { gap: 8, height: 40, borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, backgroundColor: '#fff' }]}
        >
          <Ionicons name="search" size={16} color={colors.muted} />
          <Text style={styles.muted}>ค้นหาสินค้า</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={showcase.loading && !!showcase.data} onRefresh={reload} />}
      >
        <HeroBanner />

        <View style={{ marginTop: 12 }}>
          <PromoCards />
        </View>

        {/* หมวดหมู่สินค้า */}
        <View style={{ marginTop: 28 }}>
          <SectionHeader title="หมวดหมู่สินค้า" icon="apps" />
          <View
            onLayout={(e) => setGridWidth(e.nativeEvent.layout.width - 16 * 2)}
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 }}
          >
            {homeCategories.map((c) => (
              <Pressable
                key={c.slug}
                onPress={() => router.push(`/category/${c.slug}`)}
                style={({ pressed }) => [
                  styles.card,
                  { width: categoryWidth, padding: 12, alignItems: 'center', gap: 6, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Ionicons name={CATEGORY_ICONS[c.slug] ?? 'pricetag-outline'} size={26} color={colors.text} />
                <Text numberOfLines={1} style={{ fontSize: 13, color: colors.text, fontWeight: '500' }}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>
          {categories.error && !categories.data ? <Text style={[styles.muted, { paddingHorizontal: 16 }]}>{categories.error}</Text> : null}
        </View>

        {/* เลือกเส้นทางที่เหมาะกับคุณ */}
        <View style={{ marginTop: 28 }}>
          <SectionHeader title="เลือกเส้นทางที่เหมาะกับคุณ" />
          <View style={{ paddingHorizontal: 16, gap: 12 }}>
            <PathCard
              tag="BUILD YOUR PC"
              title="จัดสเปคคอมใหม่"
              body="เลือกสเปคได้ตามงบและการใช้งาน ให้ AI ช่วยคัดชิ้นส่วนที่ประกอบด้วยกันได้จริง"
              cta="เริ่มจัดสเปคเลย"
              gradient={['#1a0507', '#3b0a10']}
              accent={colors.primary}
              icon="hardware-chip-outline"
            />
            <PathCard
              tag="UPGRADE YOUR PC"
              title="อัปเกรดคอมเก่า"
              body="มีคอมอยู่แล้ว แต่อยากแรงขึ้น? บอกสเปคเดิมกับ AI แล้วรับคำแนะนำชิ้นส่วนที่ควรอัปเกรด"
              cta="เริ่มอัปเกรดเลย"
              gradient={['#04111d', '#0b2a3d']}
              accent="#38bdf8"
              icon="trending-up-outline"
            />
          </View>
        </View>

        {/* สินค้ายอดนิยม */}
        <View style={{ marginTop: 28 }}>
          {showcase.loading && !showcase.data ? (
            <View style={{ height: 240 }}>
              <Loading />
            </View>
          ) : showcase.error && !showcase.data ? (
            <View style={{ height: 200 }}>
              <ErrorState message={showcase.error} onRetry={showcase.reload} />
            </View>
          ) : (
            showcase.data?.map((section, i) => (
              <View key={section.slug} style={{ marginBottom: 24 }}>
                <SectionHeader
                  title={i === 0 ? 'สินค้ายอดนิยม' : section.title}
                  icon={i === 0 ? 'flame' : 'pricetag'}
                  onSeeAll={() => router.push(`/category/${section.slug}`)}
                />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 6, gap: 12 }}>
                  {section.products.map((p) => (
                    <ProductCard key={p.id} product={p} category={section.slug} width={cardWidth} />
                  ))}
                </ScrollView>
              </View>
            ))
          )}
        </View>

        {/* Service badges */}
        <View style={{ paddingHorizontal: 16, gap: 10 }}>
          {BADGES.map((b) => (
            <View key={b.title} style={[styles.card, styles.row, { gap: 14, paddingVertical: 14 }]}>
              <Ionicons name={b.icon} size={28} color={colors.muted} />
              <View>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{b.title}</Text>
                <Text style={styles.muted}>{b.subtitle}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function HeaderIcon({ icon, badge, onPress }: { icon: IconName; badge?: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={icon} size={19} color={colors.text} />
      {badge ? (
        <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function PathCard(props: {
  tag: string;
  title: string;
  body: string;
  cta: string;
  gradient: [string, string];
  accent: string;
  icon: IconName;
}) {
  return (
    <Pressable onPress={() => router.push('/advisor')} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
      <LinearGradient colors={props.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 18, overflow: 'hidden' }}>
        <Ionicons name={props.icon} size={86} color={props.accent} style={{ position: 'absolute', right: 14, top: 18, opacity: 0.18 }} />
        <View style={{ alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.08)' }}>
          <Text style={{ color: props.accent, fontSize: 10, fontWeight: '700', letterSpacing: 0.6 }}>{props.tag}</Text>
        </View>
        <Text style={{ color: '#fff', fontSize: 21, fontWeight: '800', marginTop: 8 }}>{props.title}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.75)', marginTop: 4, lineHeight: 20, maxWidth: '82%' }}>{props.body}</Text>
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 14, backgroundColor: props.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{props.cta}</Text>
          <Ionicons name="arrow-forward" size={13} color="#fff" />
        </View>
      </LinearGradient>
    </Pressable>
  );
}
