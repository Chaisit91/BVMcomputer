import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '../components/motion';
import { Icon } from '../components/Icon';
import { PartPicker, PartRow, SLOTS, sum, toCartItems, toPart, without } from '../components/parts';
import { Text } from '../components/text';
import { Button, Card, colors, styles } from '../components/ui';
import { api } from '../lib/api';
import { formatBaht } from '../lib/format';
import type { AdvisorSlot, BuildCheck, UpgradeSelection } from '../lib/types';
import { useCart } from '../state/cart';

// The storefront's step order; a PC runs without a separate graphics card or CPU cooler.
const ORDER: AdvisorSlot[] = ['cpu', 'motherboard', 'gpu', 'ram', 'storage', 'psu', 'case', 'cooling'];
const OPTIONAL: AdvisorSlot[] = ['gpu', 'cooling'];
const STEPS = ORDER.map((key) => SLOTS.find((s) => s.key === key)!);

/** The storefront's /build: the customer picks every part, and the shop's rules check that they fit. */
export default function BuildScreen() {
  const cart = useCart();
  const insets = useSafeAreaInsets();
  const [parts, setParts] = useState<UpgradeSelection>({});
  const [picking, setPicking] = useState<AdvisorSlot | null>(null);
  const [check, setCheck] = useState<BuildCheck | null>(null);
  const [adding, setAdding] = useState(false);

  const count = Object.keys(parts).length;
  const missing = STEPS.filter((s) => !OPTIONAL.includes(s.key) && !parts[s.key]);

  useEffect(() => {
    setCheck(null);
    if (Object.keys(parts).length < 2) return;
    let alive = true;
    const ids = Object.fromEntries(Object.entries(parts).map(([slot, p]) => [slot, p.productId]));
    api
      .buildCompatibility(ids, 'cpu')
      .then((r) => alive && setCheck(r.build))
      .catch(() => {}); // Without the check the builder still works, as on the web.
    return () => {
      alive = false;
    };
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
    if (!missing.length) return void addAll();
    Alert.alert('ยังเลือกไม่ครบ', `ยังไม่มี ${missing.map((s) => s.label).join(', ')}`, [
      { text: 'เลือกต่อ', style: 'cancel' },
      { text: 'เพิ่มเท่าที่เลือก', onPress: () => void addAll() },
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

        {check?.issues.length ? (
          <Card style={{ gap: 10 }}>
            <Text style={styles.h2}>ผลตรวจความเข้ากันได้</Text>
            {check.issues.map((i) => {
              const color = i.status === 'incompatible' ? colors.danger : colors.warning;
              return (
                <View key={i.id} style={[styles.row, { gap: 8, alignItems: 'flex-start' }]}>
                  <Icon name={i.status === 'incompatible' ? 'xCircle' : 'alertCircle'} size={18} color={color} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '600', color: colors.text }}>{i.title}</Text>
                    <Text style={{ fontSize: 13, lineHeight: 19, color: colors.muted }}>{i.detail}</Text>
                    {i.fix ? <Text style={{ fontSize: 13, lineHeight: 19, color }}>{i.fix}</Text> : null}
                  </View>
                </View>
              );
            })}
          </Card>
        ) : check?.status === 'pass' ? (
          <View style={[styles.row, { gap: 6, justifyContent: 'center' }]}>
            <Icon name="checkCircle" size={18} color={colors.success} />
            <Text style={{ color: colors.success, fontWeight: '600' }}>ชิ้นที่เลือกใส่ด้วยกันได้</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.row, { gap: 12, padding: 12, paddingHorizontal: 16, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderColor: colors.border, backgroundColor: '#fff' }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 12, color: colors.muted }}>ราคารวม</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.price, { fontSize: 20 }]}>{formatBaht(sum(parts))}</Text>
        </View>
        <Button title="เพิ่มลงตะกร้า" loading={adding} disabled={!count || check?.status === 'fail'} onPress={confirm} />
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
