import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear, Pop, Pressable, Skeleton } from '../../components/motion';
import { Icon, type IconName } from '../../components/Icon';
import { ArticleCard } from '../../components/ArticleCard';
import { BannerImage } from '../../components/BannerImage';
import { CategoryIcon } from '../../components/categoryIcons';
import { DealCard, useElapsedSeconds } from '../../components/DealCard';
import { HeroBanner } from '../../components/HeroBanner';
import { Logo } from '../../components/Logo';
import { ProductCard } from '../../components/ProductCard';
import { PromoCards } from '../../components/PromoCards';
import { SearchButton } from '../../components/SearchBar';
import { SectionHeader } from '../../components/Section';
import { colors, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import type { ProductSummary } from '../../lib/types';
import { useCart } from '../../state/cart';
import { Text } from '../../components/text';

/** The ten part categories the storefront's home page lists (no PC sets). */
const HOME_CATEGORIES = ['cpu', 'motherboard', 'gpu', 'ram', 'storage', 'psu', 'case', 'air-cooler', 'liquid-cooler', 'cooling'];

/** The storefront's service badges (frontendweb/src/data/serviceBadges.ts). */
const BADGES: { icon: IconName; title: string; subtitle: string }[] = [
  { icon: 'truck', title: 'ส่งฟรีทั่วไทย', subtitle: 'เมื่อซื้อครบ 5,000 ขึ้นไป' },
  { icon: 'refresh-cw', title: 'เปลี่ยนคืนสินค้าง่าย', subtitle: 'เปลี่ยนใหม่ภายใน 7 วัน' },
  { icon: 'clock', title: 'รวดเร็วในการให้บริการ', subtitle: 'ตอบด่วน ตอบไว' },
  { icon: 'shieldCheck', title: 'ชำระเงินปลอดภัย', subtitle: 'ด้วยระบบออนไลน์' },
];

/**
 * Everything the storefront's home page shows, in one go. Only the popular list may fail the
 * screen; any other section that can't be loaded is simply left out, as on the web.
 */
async function loadHome() {
  const optional = <T,>(p: Promise<T[]>): Promise<T[]> => p.catch(() => []);
  const [popular, hero, promo, miniLeft, miniRight, deals, pcSets, imageLeft, imageRight, newArrivals, bestSellers, wide, articles] = await Promise.all([
    api.popular(),
    optional(api.banners('hero')),
    optional(api.banners('promo')),
    optional(api.banners('mini_promo_left')),
    optional(api.banners('mini_promo_right')),
    optional(api.specialDeals()),
    optional(api.recommendedPcSets()),
    optional(api.banners('image_banner_left')),
    optional(api.banners('image_banner_right')),
    optional(api.newArrivals()),
    optional(api.bestSellers()),
    optional(api.banners('wide_banner')),
    optional(api.articles()),
  ]);
  return {
    popular, hero, promo, deals, pcSets, newArrivals, bestSellers, articles,
    mini: [...miniLeft, ...miniRight],
    images: [...imageLeft.slice(0, 1), ...imageRight.slice(0, 1)],
    wide: wide.slice(0, 1),
  };
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { count } = useCart();
  const cardWidth = Math.min(180, (width - 16 * 2 - 12) / 2.15);
  // Three tiles per row of whatever width the grid really gets (measured, so a scrollbar can't push one off the row).
  const [gridWidth, setGridWidth] = useState(width - 16 * 2);
  // 3 per row on phones, all of them in 5 on tablets.
  const perRow = width >= 560 ? 5 : 3;
  const categoryWidth = Math.floor((gridWidth - 10 * (perRow - 1)) / perRow);

  const categories = useLoad(() => api.categories(), []);
  const home = useLoad(loadHome, []);
  const elapsed = useElapsedSeconds(home.data);
  const reload = () => {
    categories.reload();
    home.reload();
  };
  const homeCategories = (categories.data ?? []).filter((c) => HOME_CATEGORIES.includes(c.slug));

  return (
    <View style={styles.screen}>
      {/* Header: logo + cart / account, then the search bar — as the storefront's sticky top bar. */}
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: '#fff', gap: 12, borderBottomWidth: 1, borderColor: '#f1f5f9' }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Logo />
          <View style={[styles.row, { gap: 8 }]}>
            <HeaderIcon icon="shopping-cart" badge={count} onPress={() => router.push('/cart')} />
            <HeaderIcon icon="user" onPress={() => router.push('/account')} />
          </View>
        </View>
        <SearchButton label="ค้นหาสินค้า" onPress={() => router.push('/search')} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={home.loading && !!home.data} onRefresh={reload} />}
      >
        {home.data ? <Appear><HeroBanner slides={home.data.hero} /></Appear> : home.error ? null : <Skeleton kind="banner" />}
        {home.data?.promo.length ? (
          <View style={{ marginTop: 12 }}>
            <PromoCards banners={home.data.promo} />
          </View>
        ) : null}

        {/* หมวดหมู่สินค้า */}
        <View style={{ marginTop: 28 }}>
          <SectionHeader title="หมวดหมู่สินค้า" icon="gridFill" />
          {categories.data || categories.error ? null : <Skeleton kind="tiles" />}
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
                <CategoryIcon slug={c.slug} size={32} color={colors.text} />
                <Text numberOfLines={1} style={{ fontSize: 13, color: colors.text, fontWeight: '500' }}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>
          {categories.error && !categories.data ? <Text style={[styles.muted, { paddingHorizontal: 16 }]}>{categories.error}</Text> : null}
        </View>

        {/* บริการจัดสเปคและอัปเกรด */}
        <View style={{ marginTop: 28 }}>
          <SectionHeader title="บริการจัดสเปคและอัปเกรด" icon="tools" />
          <View style={{ paddingHorizontal: 16, gap: 12 }}>
            <PathCard
              tag="BUILD YOUR PC"
              title="จัดสเปคคอมใหม่"
              body="เลือกชิ้นส่วนเองทีละชิ้น ระบบช่วยตรวจว่าประกอบด้วยกันได้จริง"
              cta="เริ่มจัดสเปคเลย"
              gradient={['#1a0507', '#3b0a10']}
              accent={colors.primary}
              icon="caseFill"
              to="/build"
            />
            <PathCard
              tag="UPGRADE YOUR PC"
              title="อัปเกรดคอมเก่า"
              body="มีคอมอยู่แล้ว แต่อยากแรงขึ้น? ตรวจสอบและแนะนำชิ้นส่วนที่ควรอัปเกรด"
              cta="เริ่มอัปเกรดเลย"
              gradient={['#04111d', '#0b2a3d']}
              accent="#38bdf8"
              icon="trending-up"
              to="/upgrade"
            />
          </View>
        </View>

        {home.data ? (
          <Appear style={{ marginTop: 28, gap: 28 }}>
            <ProductRow title="สินค้ายอดนิยม" icon="fire" products={home.data.popular} width={cardWidth} seeAll="/list/popular" />
            <PromoCards banners={home.data.mini} />
            {home.data.deals.length ? (
              <View>
                <SectionHeader title="Special deals" icon="bolt" onSeeAll={() => router.push('/list/deals')} extra={<HotBadge />} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={rowStyle}>
                  {home.data.deals.map((d) => (
                    <DealCard key={d.id} deal={d} elapsed={elapsed} width={cardWidth} />
                  ))}
                </ScrollView>
              </View>
            ) : null}
            <ProductRow title="คอมเซ็ตแนะนำ" icon="pc-sets" products={home.data.pcSets} width={cardWidth} seeAll="/category/pc-sets" />
            {home.data.images.map((b) => (
              <BannerImage key={b.id} banner={b} style={{ marginHorizontal: 16, aspectRatio: 3.57, borderRadius: 12 }} />
            ))}
            <ProductRow title="สินค้ามาใหม่" icon="box" products={home.data.newArrivals} width={cardWidth} seeAll="/list/new-arrivals" />
            <ProductRow title="สินค้าขายดี" icon="trophy" products={home.data.bestSellers} width={cardWidth} seeAll="/list/best-sellers" showSold />
            {home.data.wide.map((b) => (
              <BannerImage key={b.id} banner={b} style={{ marginHorizontal: 16, height: 130, borderRadius: 10 }} />
            ))}
            {home.data.articles.length ? (
              <View>
                <SectionHeader title="บทความและรีวิว" icon="article" onSeeAll={() => router.push('/articles')} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={rowStyle}>
                  {home.data.articles.slice(0, 3).map((a) => (
                    <ArticleCard key={a.id} article={a} width={Math.min(300, width * 0.74)} />
                  ))}
                </ScrollView>
              </View>
            ) : null}
          </Appear>
        ) : home.error ? (
          <View style={{ height: 240, marginTop: 28 }}>
            <ErrorState message={home.error} onRetry={home.reload} />
          </View>
        ) : (
          <Skeleton kind="strip" count={2} style={{ marginTop: 28 }} />
        )}

        {/* Service badges */}
        <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 28 }}>
          {BADGES.map((b) => (
            <View key={b.title} style={[styles.card, styles.row, { gap: 14, paddingVertical: 14 }]}>
              <Icon name={b.icon} size={28} color={colors.muted} />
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

const rowStyle = { paddingHorizontal: 16, paddingBottom: 6, gap: 12 };

function ProductRow({ title, icon, products, width, seeAll, showSold }: { title: string; icon: IconName; products: ProductSummary[]; width: number; seeAll: Href; showSold?: boolean }) {
  if (products.length === 0) return null;
  return (
    <View>
      <SectionHeader title={title} icon={icon} onSeeAll={() => router.push(seeAll)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={rowStyle}>
        {products.map((p) => (
          <ProductCard key={p.id} product={p} category={p.categorySlug ?? ''} width={width} showSold={showSold} />
        ))}
      </ScrollView>
    </View>
  );
}

function HotBadge() {
  return (
    <View style={{ backgroundColor: colors.primary, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>HOT</Text>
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
      <Icon name={icon} size={19} color={colors.text} />
      {badge ? (
        <Pop on={badge} style={{ position: 'absolute', top: -2, right: -2, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>{badge > 99 ? '99+' : badge}</Text>
        </Pop>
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
  to: Href;
}) {
  return (
    <Pressable onPress={() => router.push(props.to)} style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
      <LinearGradient colors={props.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16, padding: 18, overflow: 'hidden' }}>
        <Icon name={props.icon} size={86} color={props.accent} style={{ position: 'absolute', right: 14, top: 18, opacity: 0.18 }} />
        <View style={{ alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.08)' }}>
          <Text style={{ color: props.accent, fontSize: 10, fontWeight: '700', letterSpacing: 0.6 }}>{props.tag}</Text>
        </View>
        <Text style={{ color: '#fff', fontSize: 21, fontWeight: '800', marginTop: 8 }}>{props.title}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.75)', marginTop: 4, lineHeight: 20, maxWidth: '82%' }}>{props.body}</Text>
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 14, backgroundColor: props.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{props.cta}</Text>
          <Icon name="arrow-right" size={13} color="#fff" />
        </View>
      </LinearGradient>
    </Pressable>
  );
}
