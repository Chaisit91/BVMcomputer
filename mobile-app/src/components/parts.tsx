import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Alert, FlatList, Keyboard, Modal, ScrollView, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear, Pressable } from './motion';
import { Icon } from './Icon';
import { Chip, FilterChips } from './select';
import { applyBrowse, buildFilterDefs, buildSortOptions, emptyBrowseState, type BrowseState } from '../lib/buildFilters';
import { api } from '../lib/api';
import { formatBaht } from '../lib/format';
import type { AdvisorSlot, CartItem, ProductSummary, UpgradePart, UpgradeSelection } from '../lib/types';
import { ProductInfo } from './ProductInfo';
import { SearchBar } from './SearchBar';
import { Text } from './text';
import { Button, colors, Empty, ErrorState, Loading, styles, useLoad } from './ui';

// Shared by the PC builder (/build) and the upgrade planner (/upgrade).

export const SLOTS: { key: AdvisorSlot; label: string }[] = [
  { key: 'cpu', label: 'ซีพียู' },
  { key: 'gpu', label: 'การ์ดจอ' },
  { key: 'motherboard', label: 'เมนบอร์ด' },
  { key: 'ram', label: 'แรม' },
  { key: 'storage', label: 'ที่เก็บข้อมูล' },
  { key: 'psu', label: 'พาวเวอร์ซัพพลาย' },
  { key: 'case', label: 'เคส' },
  { key: 'cooling', label: 'ชุดระบายความร้อนซีพียู' },
];
export const LABEL = Object.fromEntries(SLOTS.map((s) => [s.key, s.label])) as Record<AdvisorSlot, string>;

export type SlotProduct = ProductSummary & { categorySlug: string };
const lists = new Map<AdvisorSlot, Promise<SlotProduct[]>>();

/** A slot's products, loaded once. "cooling" means CPU coolers: air and liquid, not case fans. */
export function slotProducts(slot: AdvisorSlot): Promise<SlotProduct[]> {
  const cached = lists.get(slot);
  if (cached) return cached;
  const slugs = slot === 'cooling' ? ['air-cooler', 'liquid-cooler'] : [slot];
  const load = Promise.all(slugs.map(async (slug) => (await api.products(slug)).map((p) => ({ ...p, categorySlug: slug })))).then((l) => l.flat());
  lists.set(slot, load);
  load.catch(() => lists.delete(slot));
  return load;
}

export const sum = (selection: UpgradeSelection) => Object.values(selection).reduce((n, p) => n + p.price, 0);

/** A picked product as the build / upgrade screens keep it. */
export const toPart = (p: SlotProduct): UpgradePart => ({ productId: p.id, name: p.name, price: p.price, image: p.imageUrl });

/** The same selection without one slot. */
export function without(selection: UpgradeSelection, slot: AdvisorSlot): UpgradeSelection {
  const rest = { ...selection };
  delete rest[slot];
  return rest;
}

/** The category whose product page a part is on; a cooler is air or liquid. */
async function categoryOf(slot: AdvisorSlot, id: string): Promise<string> {
  return slot === 'cooling' ? ((await slotProducts(slot)).find((x) => x.id === id)?.categorySlug ?? slot) : slot;
}

/** Opens a part's product page; the build or upgrade underneath is kept. */
export async function openPart(slot: AdvisorSlot, id: string) {
  try {
    router.push(`/product/${await categoryOf(slot, id)}/${id}`);
  } catch {
    Alert.alert('เปิดรายละเอียดไม่สำเร็จ', 'กรุณาลองใหม่');
  }
}

/** Cart lines for the picked parts, each with its real category. */
export async function toCartItems(selection: UpgradeSelection): Promise<Omit<CartItem, 'quantity'>[]> {
  const picks = Object.entries(selection) as [AdvisorSlot, UpgradePart][];
  return Promise.all(
    picks.map(async ([slot, p]) => ({
      productId: p.productId,
      category: await categoryOf(slot, p.productId),
      name: p.name,
      price: p.price,
      imageUrl: p.image,
    })),
  );
}

export const Photo = ({ uri, size }: { uri?: string | null; size: number }) => (
  <Image source={uri ? { uri } : null} style={{ width: size, height: size, borderRadius: 8, backgroundColor: '#fff' }} contentFit="contain" transition={250} />
);

export function Line({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      <Text style={{ color: color ?? colors.muted }}>{label}</Text>
      <Text style={{ color: color ?? colors.text, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

/** One slot of the PC. Empty: tap to pick. Filled: tap for the product's details, "เปลี่ยน" to pick another. */
export function PartRow({ slot, label, part, empty = 'เลือกรุ่น', onPick, onClear }: { slot: AdvisorSlot; label: string; part?: UpgradePart; empty?: string; onPick: () => void; onClear: () => void }) {
  return (
    <Pressable
      onPress={() => (part ? void openPart(slot, part.productId) : onPick())}
      style={({ pressed }) => [styles.row, { gap: 12, paddingVertical: 10, borderTopWidth: 1, borderColor: '#f1f5f9', opacity: pressed ? 0.7 : 1 }]}
    >
      {part ? <Photo uri={part.image} size={52} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 12, color: colors.muted }}>{label}</Text>
        <Text style={{ color: part ? colors.text : colors.muted, lineHeight: 20 }}>{part?.name ?? empty}</Text>
        {part ? (
          <View style={[styles.row, { gap: 16, marginTop: 2 }]}>
            <Text style={[styles.price, { fontSize: 13 }]}>{formatBaht(part.price)}</Text>
            <Pressable onPress={onPick} hitSlop={10} accessibilityLabel={`เปลี่ยน${label}`}>
              <Text style={{ fontSize: 13, color: colors.muted, textDecorationLine: 'underline' }}>เปลี่ยน</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      {part ? (
        <Pressable onPress={onClear} hitSlop={10} accessibilityLabel={`ลบ${label}`}>
          <Icon name="x" size={20} color={colors.muted} />
        </Pressable>
      ) : (
        <Icon name="chevron-right" size={18} color={colors.muted} />
      )}
    </Pressable>
  );
}

/** A product's details inside the picker: a page of its own would open behind the picker's window. */
function PartDetails({ product, blockedReason, onPick, onBack }: { product: SlotProduct; blockedReason?: string; onPick: () => void; onBack: () => void }) {
  // Laid over the picker, so SafeAreaView's padding doesn't reach it: keep clear of the notch and home bar here.
  const insets = useSafeAreaInsets();
  const { data, error, loading, reload } = useLoad(() => api.product(product.categorySlug, product.id), [product.id]);
  let content: ReactNode;
  if (data) content = <ProductInfo product={data} category={product.categorySlug} />;
  else content = loading ? <Loading kind="detail" /> : <ErrorState message={error ?? 'โหลดไม่สำเร็จ'} onRetry={reload} />;
  return (
    <Appear from="right" style={[styles.screen, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }]}>
      <Pressable onPress={onBack} accessibilityLabel="กลับไปรายการ" style={[styles.row, { gap: 6, padding: 16, paddingTop: insets.top + 16, backgroundColor: '#fff' }]}>
        <Icon name="chevron-left" size={22} color={colors.primary} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>รายละเอียดสินค้า</Text>
      </Pressable>
      <View style={{ flex: 1 }}>{content}</View>
      <View style={{ padding: 12, paddingBottom: insets.bottom + 12, gap: 8, borderTopWidth: 1, borderColor: colors.border, backgroundColor: '#fff' }}>
        {blockedReason ? <Text style={{ fontSize: 13, color: colors.danger }}>{blockedReason}</Text> : null}
        <Button title="เลือกชิ้นนี้" disabled={!!blockedReason} onPress={onPick} />
      </View>
    </Appear>
  );
}

/** Parts that fit come first, as on the storefront. "unchecked" and "unmapped" lack the spec data to tell. */
const FIT_ORDER: Record<string, number> = { compatible: 0, unchecked: 1, warning: 2, unmapped: 3, incompatible: 4 };

/**
 * Full-screen product search for one slot. Models that don't fit the parts in `fitWith`, or cost
 * more than `budget`, stay hidden until asked for. Tapping a product shows its details; its
 * button picks it. With `strict`, one that doesn't fit can be
 * looked at but not picked (the PC builder's rule); an upgrade may pick it and change the rest too.
 */
export function PartPicker({ slot, budget, fitWith, strict = false, onPick, onClose }: { slot: AdvisorSlot; budget?: number; fitWith?: UpgradeSelection; strict?: boolean; onPick: (p: SlotProduct) => void; onClose: () => void }) {
  const { data, error, loading, reload } = useLoad(() => slotProducts(slot), [slot]);
  // If the check can't be made nothing is hidden, and the picker says so.
  const fit = useLoad(async () => {
    if (!fitWith) return null;
    const ids = Object.fromEntries(Object.entries(fitWith).map(([key, p]) => [key, p.productId]));
    return (await api.buildCompatibility(ids, slot)).options;
  }, [slot]);
  const verdicts = fit.data;
  const [browse, setBrowse] = useState<BrowseState>(emptyBrowseState);
  const [showAll, setShowAll] = useState(false);
  const [viewing, setViewing] = useState<SlotProduct | null>(null);
  /** Why a product can't be picked here; undefined when it can. */
  const blockedReason = (id: string) => (strict && verdicts?.[id]?.status === 'incompatible' ? (verdicts[id].reason ?? 'ใช้ร่วมกันไม่ได้') : undefined);
  const { list, hidden } = useMemo(() => {
    const order = (p: SlotProduct) => FIT_ORDER[verdicts?.[p.id]?.status ?? 'unmapped'] ?? 3;
    const sellable = (data ?? []).filter((p) => !fitWith || p.inStock !== false);
    const found = applyBrowse(verdicts ? [...sellable].sort((a, b) => order(a) - order(b)) : sellable, buildFilterDefs[slot], browse, (p) => order(p) === 4);
    const suitable = found.filter((p) => (budget === undefined || p.price <= budget) && verdicts?.[p.id]?.status !== 'incompatible');
    return { list: showAll ? found : suitable, hidden: found.length - suitable.length };
  }, [data, slot, browse, budget, showAll, verdicts, fitWith]);

  return (
    <Modal animationType="slide" onRequestClose={() => (viewing ? setViewing(null) : onClose())}>
      <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <View style={[styles.row, { justifyContent: 'space-between', padding: 16 }]}>
          <Text style={styles.h2}>เลือก{LABEL[slot]}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="ปิด">
            <Icon name="x" size={24} color={colors.text} />
          </Pressable>
        </View>
        <SearchBar value={browse.query} onChangeText={(query) => setBrowse((b) => ({ ...b, query }))} placeholder="ค้นหาชื่อรุ่น" style={{ marginHorizontal: 16 }} />
        {data ? (
          <View style={{ gap: 8, paddingTop: 10 }}>
            <FilterChips slot={slot} products={data} state={browse} onChange={setBrowse} inset={16} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              {buildSortOptions.map((s) => (
                <Chip key={s.value} label={s.label} active={browse.sort === s.value} onPress={() => setBrowse((b) => ({ ...b, sort: s.value }))} />
              ))}
            </ScrollView>
          </View>
        ) : null}
        {fit.error && !fit.loading ? (
          <View style={[styles.row, { gap: 12, marginHorizontal: 16, marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: colors.warningSoft }]}>
            <Text style={{ flex: 1, fontSize: 13, color: '#92400e' }}>ตรวจความเข้ากันได้ไม่สำเร็จ รุ่นที่แสดงอาจใส่ด้วยกันไม่ได้</Text>
            <Pressable hitSlop={8} onPress={fit.reload}>
              <Text style={{ fontWeight: '600', color: '#92400e', textDecorationLine: 'underline' }}>ตรวจอีกครั้ง</Text>
            </Pressable>
          </View>
        ) : null}
        {budget !== undefined || hidden > 0 ? (
          <View style={[styles.row, { justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingTop: 10 }]}>
            <Text style={[styles.muted, { flexShrink: 1 }]}>{budget !== undefined ? `งบที่เหลือ ${formatBaht(Math.max(0, budget))}` : showAll ? 'รุ่นสีจางใส่ด้วยกันไม่ได้' : 'แสดงเฉพาะรุ่นที่ใส่ด้วยกันได้'}</Text>
            {hidden > 0 ? (
              <Pressable hitSlop={8} onPress={() => setShowAll((v) => !v)}>
                <Text style={{ color: colors.primary, fontWeight: '600' }}>{showAll ? 'เฉพาะรุ่นที่เหมาะ' : `แสดงทั้งหมด (ซ่อน ${hidden} รุ่น)`}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {budget !== undefined && hidden > 0 && !showAll ? <Text style={[styles.muted, { paddingHorizontal: 16, paddingTop: 4, fontSize: 12 }]}>ซ่อนรุ่นที่เกินงบหรือใส่กับเครื่องนี้ไม่ได้</Text> : null}
        {!data || (fit.loading && !verdicts) ? (
          loading || fit.loading ? <Loading kind="rows" /> : <ErrorState message={error ?? 'โหลดไม่สำเร็จ'} onRetry={reload} />
        ) : (
          <Appear style={{ flex: 1 }}>
          <FlatList
            data={list}
            keyExtractor={(p) => p.id}
            contentContainerStyle={{ padding: 16, gap: 10 }}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Empty message={hidden && !showAll ? 'ไม่มีรุ่นที่เหมาะกับชิ้นที่เลือกไว้' : 'ไม่พบรุ่นที่ค้นหา'} />}
            renderItem={({ item }) => {
              const verdict = verdicts?.[item.id];
              const unfit = verdict?.status === 'incompatible';
              const blocked = !!blockedReason(item.id);
              return (
                <Pressable
                  onPress={() => {
                    Keyboard.dismiss();
                    setViewing(item);
                  }}
                  style={({ pressed }) => [styles.card, styles.row, { padding: 12, gap: 12, opacity: pressed ? 0.85 : 1 }]}>
                  <View style={{ opacity: blocked ? 0.5 : 1 }}>
                    <Photo uri={item.imageUrl} size={60} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: blocked ? colors.muted : colors.text, lineHeight: 20 }}>{item.name}</Text>
                    <Text style={[styles.price, { fontSize: 14 }]}>{formatBaht(item.price)}</Text>
                    {unfit ? <Text style={{ fontSize: 12, color: colors.danger }}>{verdict?.reason ?? 'ใช้ร่วมกันไม่ได้'}</Text> : null}
                    {verdict?.reason && (verdict.status === 'warning' || verdict.status === 'unchecked') ? <Text style={{ fontSize: 12, lineHeight: 18, color: colors.warning }}>{verdict.reason}</Text> : null}
                    <Text style={{ fontSize: 12, color: colors.muted, textDecorationLine: 'underline', marginTop: 2 }}>ดูรายละเอียด</Text>
                  </View>
                  {blocked ? null : <Button title="เลือก" onPress={() => onPick(item)} style={{ height: 40, paddingHorizontal: 16 }} />}
                </Pressable>
              );
            }}
          />
          </Appear>
        )}
        {viewing ? <PartDetails product={viewing} blockedReason={blockedReason(viewing.id)} onBack={() => setViewing(null)} onPick={() => onPick(viewing)} /> : null}
      </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
