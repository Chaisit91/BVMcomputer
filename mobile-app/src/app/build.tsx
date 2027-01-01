import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '../components/motion';
import { Icon } from '../components/Icon';
import { PartPicker, PartRow, SLOTS, slotProducts, sum, toCartItems, toPart, without } from '../components/parts';
import { Text } from '../components/text';
import { Button, Card, colors, styles } from '../components/ui';
import { api } from '../lib/api';
import { STORE_URL } from '../lib/config';
import { formatBaht } from '../lib/format';
import type { AdvisorSlot, BuildCheck, UpgradePart, UpgradeSelection } from '../lib/types';
import { BUILD_KEY } from '../state/auth';
import { useCart } from '../state/cart';

// The storefront's step order; a PC runs without a separate graphics card or CPU cooler.
const ORDER: AdvisorSlot[] = ['cpu', 'motherboard', 'gpu', 'ram', 'storage', 'psu', 'case', 'cooling'];
const OPTIONAL: AdvisorSlot[] = ['gpu', 'cooling'];
const STEPS = ORDER.map((key) => SLOTS.find((s) => s.key === key)!);

const VERDICT = {
  pass: { icon: 'checkCircle', color: colors.success, text: 'ชิ้นส่วนที่เลือกเข้ากันได้' },
  unknown: { icon: 'alertCircle', color: colors.warning, text: 'ไม่พบข้อขัดแย้ง แต่บางข้อยังต้องยืนยัน' },
  fail: { icon: 'xCircle', color: colors.danger, text: 'มีชิ้นส่วนที่ใช้ร่วมกันไม่ได้' },
} as const;

const RETRY_DELAYS = [5_000, 15_000, 30_000, 60_000];
const idsOf = (parts: UpgradeSelection) => Object.fromEntries(Object.entries(parts).map(([slot, p]) => [slot, p.productId]));

/** The shop's verdict on the picked parts. When the backend doesn't answer it tries again by itself. */
function useBuildCheck(parts: UpgradeSelection) {
  const [state, setState] = useState<{ parts: UpgradeSelection; check: BuildCheck | null } | null>(null);
  const [run, setRun] = useState(0);
  const failures = useRef(0);
  const retry = useCallback(() => {
    setState(null);
    setRun((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!Object.keys(parts).length) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    api.buildCompatibility(idsOf(parts), 'cpu').then(
      (r) => {
        if (!alive) return;
        failures.current = 0;
        setState({ parts, check: r.build });
      },
      () => {
        if (!alive) return;
        setState({ parts, check: null });
        timer = setTimeout(retry, RETRY_DELAYS[Math.min(failures.current++, RETRY_DELAYS.length - 1)]);
      },
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [parts, run, retry]);
  // An answer about other parts is no answer.
  const current = state?.parts === parts ? state : null;
  return { check: current?.check ?? null, failed: !!current && !current.check, retry };
}

/** The saved build with today's names and prices; parts no longer sold are dropped. */
async function restoreBuild(): Promise<UpgradeSelection> {
  const saved = JSON.parse((await AsyncStorage.getItem(BUILD_KEY)) ?? '{}') as UpgradeSelection;
  const rows = await Promise.all(
    (Object.entries(saved) as [AdvisorSlot, UpgradePart][]).map(async ([slot, part]) => {
      const products = await slotProducts(slot).catch(() => null);
      if (!products) return [[slot, part] as const]; // Offline: show it as it was saved.
      const product = products.find((p) => p.id === part.productId);
      return product && product.inStock !== false ? [[slot, toPart(product)] as const] : [];
    }),
  );
  return Object.fromEntries(rows.flat());
}

/** The storefront's /build: the customer picks every part, and the shop's rules check that they fit. */
export default function BuildScreen() {
  const cart = useCart();
  const insets = useSafeAreaInsets();
  const [parts, setParts] = useState<UpgradeSelection>({});
  const [picking, setPicking] = useState<AdvisorSlot | null>(null);
  const [adding, setAdding] = useState(false);

  const count = Object.keys(parts).length;
  const missing = STEPS.filter((s) => !OPTIONAL.includes(s.key) && !parts[s.key]);

  const { check, failed, retry } = useBuildCheck(parts);

  // The build is kept on the phone, so leaving the app doesn't lose it.
  const restored = useRef(false);
  useEffect(() => {
    let alive = true;
    restoreBuild()
      .then((saved) => alive && setParts((now) => ({ ...saved, ...now })))
      .catch(() => {})
      .finally(() => (restored.current = true));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (restored.current) AsyncStorage.setItem(BUILD_KEY, JSON.stringify(parts)).catch(() => {});
  }, [parts]);

  const addAll = async () => {
    setAdding(true);
    try {
      (await toCartItems(parts)).forEach((item) => cart.add(item));
      router.push('/cart');
    } catch {
      Alert.alert('เพิ่มลงตะกร้าไม่สำเร็จ', 'กรุณาลองใหม่');
    } finally {
      setAdding(false);
    }
  };
  const confirm = () => {
    const notes = [
      missing.length ? `ยังไม่ได้เลือก ${missing.map((s) => s.label).join(', ')}` : '',
      ...(check?.issues.map((i) => i.detail || i.title) ?? []),
      ...(check?.skipped?.map((s) => `${s.title}: ${s.detail}`) ?? []),
    ].filter(Boolean);
    if (!notes.length) return void addAll();
    Alert.alert('ควรเช็กก่อนสั่งซื้อ', notes.join('\n\n'), [
      { text: 'กลับไปแก้', style: 'cancel' },
      { text: 'เพิ่มลงตะกร้า', onPress: () => void addAll() },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        <Card style={{ gap: 4 }}>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <Text style={styles.h2}>เลือกชิ้นส่วน</Text>
            {count ? (
              <Pressable hitSlop={8} onPress={() => setParts({})}>
                <Text style={{ color: colors.muted, textDecorationLine: 'underline' }}>ล้างทั้งหมด</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={[styles.muted, { marginBottom: 6 }]}>เลือกแล้ว {count} จาก {STEPS.length} ชิ้น ระบบแสดงเฉพาะรุ่นที่ใส่ด้วยกันได้</Text>
          {STEPS.map((s) => (
            <PartRow
              key={s.key}
              slot={s.key}
              label={OPTIONAL.includes(s.key) ? `${s.label} (ไม่บังคับ)` : s.label}
              part={parts[s.key]}
              onPick={() => setPicking(s.key)}
              onClear={() => setParts(without(parts, s.key))}
            />
          ))}
        </Card>

        {!count ? null : failed ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: colors.text, lineHeight: 22 }}>ตรวจความเข้ากันได้ไม่สำเร็จ จึงยังเพิ่มชุดนี้ลงตะกร้าไม่ได้</Text>
            <Pressable hitSlop={8} onPress={retry}>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>ตรวจอีกครั้ง</Text>
            </Pressable>
          </Card>
        ) : check ? (
          <CheckResult check={check} />
        ) : (
          <Text style={[styles.muted, { textAlign: 'center' }]}>กำลังตรวจความเข้ากันได้...</Text>
        )}
        {STORE_URL && parts.case ? (
          <Button title="ดูเครื่องแบบ 3D" variant="outline" onPress={() => void Linking.openURL(`${STORE_URL}/build/3d?${new URLSearchParams(idsOf(parts)).toString()}`).catch(() => Alert.alert('เปิดหน้า 3D ไม่สำเร็จ', 'กรุณาลองใหม่'))} />
        ) : null}
      </ScrollView>

      <View style={[styles.row, { gap: 12, padding: 12, paddingHorizontal: 16, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderColor: colors.border, backgroundColor: '#fff' }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 12, color: colors.muted }}>ราคารวม</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.price, { fontSize: 20 }]}>{formatBaht(sum(parts))}</Text>
        </View>
        <Button title="เพิ่มลงตะกร้า" loading={adding} disabled={!check || check.status === 'fail'} onPress={confirm} />
      </View>

      {picking ? (
        <PartPicker
          slot={picking}
          strict
          fitWith={without(parts, picking)}
          onClose={() => setPicking(null)}
          onPick={(p) => {
            setParts({ ...parts, [picking]: toPart(p) });
            setPicking(null);
          }}
        />
      ) : null}
    </View>
  );
}

function CheckResult({ check }: { check: BuildCheck }) {
  const verdict = check.status === 'empty' || (check.status === 'pass' && check.skipped?.length) ? VERDICT.unknown : VERDICT[check.status];
  return (
    <Card style={{ gap: 10 }}>
      <Text style={styles.h2}>ตรวจความเข้ากันได้</Text>
      <View style={[styles.row, { gap: 8 }]}>
        <Icon name={verdict.icon} size={18} color={verdict.color} />
        <Text style={{ flex: 1, color: verdict.color, fontWeight: '600', lineHeight: 21 }}>{verdict.text}</Text>
      </View>
      {check.passedCount ? <Text style={styles.muted}>ผ่านการตรวจ {check.passedCount} ข้อ</Text> : null}
      {check.issues.map((i) => {
        const color = i.status === 'incompatible' ? colors.danger : colors.warning;
        return (
          <View key={i.id}>
            <Text style={{ fontWeight: '600', color }}>{i.title}</Text>
            {i.detail ? <Text style={{ fontSize: 13, lineHeight: 20, color: colors.text }}>{i.detail}</Text> : null}
            {i.fix ? <Text style={{ fontSize: 13, lineHeight: 20, color: colors.muted }}>แนะนำ: {i.fix}</Text> : null}
          </View>
        );
      })}
      {check.skipped?.length ? (
        <View style={{ gap: 4 }}>
          <Text style={{ fontWeight: '600', color: colors.warning }}>ยังไม่ได้ตรวจ {check.skipped.length} ข้อ เพราะไม่มีข้อมูลสเปค</Text>
          {check.skipped.map((s) => (
            <Text key={s.title + s.detail} style={{ fontSize: 13, lineHeight: 20, color: colors.muted }}>{s.title}: {s.detail}</Text>
          ))}
        </View>
      ) : null}
      <Text style={{ fontSize: 12, lineHeight: 18, color: colors.muted }}>ตรวจจากข้อมูลสเปคที่มี ไม่แทนการประกอบจริง ข้อที่ต้องยืนยันสอบถามแอดมินได้</Text>
    </Card>
  );
}
