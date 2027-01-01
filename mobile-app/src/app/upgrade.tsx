import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { Appear, Pressable, Skeleton } from '../components/motion';
import { Icon } from '../components/Icon';
import { LABEL, Line, openPart, PartPicker, PartRow, Photo, SLOTS, sum, toCartItems, toPart, without } from '../components/parts';
import { Text, TextInput } from '../components/text';
import { Button, Card, colors, styles } from '../components/ui';
import { api } from '../lib/api';
import { formatBaht } from '../lib/format';
import type { AdvisorSlot, UpgradeAnalysis, UpgradePart, UpgradeSelection, UpgradeSet } from '../lib/types';
import { useAuth } from '../state/auth';
import { useCart } from '../state/cart';

// The values are the storefront's; the buttons drop the English part.
const USAGES = ['เล่นเกม (Gaming)', 'ทำงาน (Work)', 'สตรีมมิ่ง (Streaming)', 'ตัดต่อ/กราฟิก (Creator)', 'ใช้งานทั่วไป (General)'];
const MIN_BUDGET = 500;

/** The storefront's upgrade flow on one screen: the current PC, budget and use, then the parts to change. */
export default function UpgradeScreen() {
  const cart = useCart();
  const { user } = useAuth();
  const scroll = useRef<ScrollViewInstance>(null);
  const [current, setCurrent] = useState<UpgradeSelection>({});
  const [budget, setBudget] = useState('');
  const [usage, setUsage] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [upgrades, setUpgrades] = useState<UpgradeSelection>({});
  const [picking, setPicking] = useState<{ slot: AdvisorSlot; target: 'current' | 'upgrade' } | null>(null);
  const [sets, setSets] = useState<UpgradeSet[] | null>(null);
  const [analysis, setAnalysis] = useState<UpgradeAnalysis | null>(null);
  const [busy, setBusy] = useState<'sets' | 'analyze' | 'cart' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const baht = Number(budget);
  const missing = SLOTS.filter((s) => !current[s.key]);
  const problem = missing.length ? `ยังไม่ได้เลือก ${missing.map((s) => s.label).join(', ')}` : baht < MIN_BUDGET ? `กรุณากรอกงบอย่างน้อย ${MIN_BUDGET} บาท` : !usage ? 'กรุณาเลือกการใช้งานหลัก' : null;
  const total = sum(upgrades);
  const chosen = Object.keys(upgrades).length;

  const go = (next: 1 | 2) => {
    setStep(next);
    setError(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const next = () => {
    if (problem) return setError(problem);
    go(2);
  };
  /** Earlier AI answers no longer match once the PC, budget or use changes. */
  const editCurrent = (change: () => void) => {
    change();
    setSets(null);
    setAnalysis(null);
    setError(null);
  };
  const editUpgrades = (selection: UpgradeSelection) => {
    setUpgrades(selection);
    setAnalysis(null);
  };
  const run = async (kind: 'sets' | 'analyze', work: () => Promise<void>) => {
    // The AI is for members, as on the web.
    if (!user) return router.push('/login');
    setBusy(kind);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'เกิดข้อผิดพลาด กรุณาลองใหม่');
    } finally {
      setBusy(null);
    }
  };
  const askSets = () =>
    run('sets', async () => {
      const { sets: found } = await api.upgradeSets({ currentSpec: current, budget, usage });
      setSets(found);
      if (!found.length) setError('ยังจัดชุดที่เหมาะกับงบนี้ไม่ได้ ลองเพิ่มงบหรือเลือกชิ้นส่วนเอง');
    });
  const analyze = () => run('analyze', async () => setAnalysis(await api.upgradeAnalyze({ currentSpec: current, upgrades, budget, usage })));

  const addAllToCart = async () => {
    setBusy('cart');
    try {
      (await toCartItems(upgrades)).forEach((item) => cart.add(item));
      router.push('/cart');
    } catch {
      Alert.alert('เพิ่มลงตะกร้าไม่สำเร็จ', 'กรุณาลองใหม่');
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {step === 1 ? (
          <Appear key="1" style={{ gap: 16 }}>
            <Card style={{ gap: 4 }}>
              <Text style={styles.h2}>สเปคเครื่องปัจจุบัน</Text>
              <Text style={[styles.muted, { marginBottom: 6 }]}>เลือกรุ่นที่ใช้อยู่ให้ครบทุกชิ้น</Text>
              {SLOTS.map((s) => (
                <PartRow
                  key={s.key}
                  slot={s.key}
                  label={s.label}
                  part={current[s.key]}
                  onPick={() => setPicking({ slot: s.key, target: 'current' })}
                  onClear={() => editCurrent(() => setCurrent(without(current, s.key)))}
                />
              ))}
            </Card>
            <Card style={{ gap: 12 }}>
              <Text style={styles.h2}>งบประมาณ</Text>
              <View style={[styles.row, styles.input, { paddingVertical: 0 }]}>
                <Text style={{ fontSize: 17, color: colors.muted }}>฿</Text>
                <TextInput
                  value={budget ? baht.toLocaleString('en-US') : ''}
                  onChangeText={(v) => editCurrent(() => setBudget(v.replace(/\D/g, '').replace(/^0+/, '').slice(0, 7)))}
                  keyboardType="number-pad"
                  placeholder="เช่น 15,000"
                  placeholderTextColor={colors.muted}
                  accessibilityLabel="งบประมาณ"
                  style={{ flex: 1, height: 46, paddingLeft: 8, fontSize: 17, color: colors.text }}
                />
              </View>
              <Text style={[styles.h2, { marginTop: 4 }]}>การใช้งานหลัก</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {USAGES.map((u) => (
                  <Pressable
                    key={u}
                    onPress={() => editCurrent(() => setUsage(u))}
                    style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: usage === u ? colors.primary : colors.border, backgroundColor: usage === u ? colors.primarySoft : '#fff' }}
                  >
                    <Text style={{ color: usage === u ? colors.primary : colors.text, fontWeight: usage === u ? '700' : '400' }}>{u.replace(/\s*\(.*$/, '')}</Text>
                  </Pressable>
                ))}
              </View>
            </Card>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button title="เลือกชิ้นส่วนอัปเกรด" onPress={next} />
          </Appear>
        ) : (
          <Appear key="2" from="right" style={{ gap: 16 }}>
            <Pressable onPress={() => go(1)} hitSlop={8} style={[styles.row, { gap: 4 }]}>
              <Icon name="chevron-left" size={16} color={colors.primary} />
              <Text style={{ color: colors.primary, fontWeight: '600' }}>แก้สเปคเดิมหรืองบ</Text>
            </Pressable>

            <Card style={{ gap: 4 }}>
              <Text style={styles.h2}>ชิ้นที่จะอัปเกรด</Text>
              <Text style={[styles.muted, { marginBottom: 6 }]}>เลือกเองเฉพาะชิ้นที่อยากเปลี่ยน หรือให้ AI จัดชุดให้แล้วค่อยปรับ</Text>
              {SLOTS.map((s) => (
                <PartRow key={s.key} slot={s.key} label={s.label} part={upgrades[s.key]} empty="ใช้ของเดิม" onPick={() => setPicking({ slot: s.key, target: 'upgrade' })} onClear={() => editUpgrades(without(upgrades, s.key))} />
              ))}
              <View style={{ gap: 4, marginTop: 10 }}>
                <Line label={`รวม ${chosen} ชิ้น`} value={formatBaht(total)} />
                <Line label="งบประมาณ" value={formatBaht(baht)} />
                <Line label={total > baht ? 'เกินงบ' : 'เหลือ'} value={formatBaht(Math.abs(baht - total))} color={total > baht ? colors.danger : colors.success} />
              </View>
            </Card>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button title={sets ? 'ขอชุดใหม่' : 'ให้ AI จัดชุดสเปคให้'} variant="outline" loading={busy === 'sets'} disabled={busy !== null} onPress={() => void askSets()} />
            {busy === 'sets' ? <Text style={[styles.muted, { textAlign: 'center' }]}>กำลังจัดชุดอัปเกรดให้ ใช้เวลาประมาณ 1 นาที</Text> : null}
            {busy === 'sets' ? <Skeleton kind="rows" count={3} style={{ marginHorizontal: -16 }} /> : null}
            {sets?.map((set, i) => (
              <Appear key={set.id} delay={i * 80}>
              <SetCard set={set} budget={baht} onUse={() => {
                editUpgrades(Object.fromEntries(set.items.map((i) => [i.category, i.product])));
                scroll.current?.scrollTo({ y: 0, animated: true });
              }} />
              </Appear>
            ))}

            <Button title="ตรวจความเข้ากันได้และขอคำแนะนำ" variant="outline" loading={busy === 'analyze'} disabled={busy !== null} onPress={() => void analyze()} />
            {busy === 'analyze' ? <Text style={[styles.muted, { textAlign: 'center' }]}>กำลังวิเคราะห์ ใช้เวลาประมาณ 1 นาที</Text> : null}
            {busy === 'analyze' ? <Skeleton kind="rows" count={3} style={{ marginHorizontal: -16 }} /> : null}
            {analysis ? <Appear><Analysis result={analysis} onAdd={(slot, part) => editUpgrades({ ...upgrades, [slot]: part })} /></Appear> : null}
            <Button title={`เพิ่มลงตะกร้า ${chosen} ชิ้น`} loading={busy === 'cart'} disabled={!chosen || busy !== null} onPress={() => void addAllToCart()} />
          </Appear>
        )}
      </ScrollView>

      {picking ? (
        <PartPicker
          slot={picking.slot}
          // Parts already chosen for other slots come out of the budget first.
          budget={picking.target === 'upgrade' ? baht - sum(without(upgrades, picking.slot)) : undefined}
          // The PC after the upgrade, without this slot: each option is checked against it.
          fitWith={picking.target === 'upgrade' ? without({ ...current, ...upgrades }, picking.slot) : undefined}
          onClose={() => setPicking(null)}
          onPick={(p) => {
            const part = toPart(p);
            if (picking.target === 'current') editCurrent(() => setCurrent({ ...current, [picking.slot]: part }));
            else editUpgrades({ ...upgrades, [picking.slot]: part });
            setPicking(null);
          }}
        />
      ) : null}
    </View>
  );
}

function SetCard({ set, budget, onUse }: { set: UpgradeSet; budget: number; onUse: () => void }) {
  return (
    <Card style={{ gap: 10 }}>
      <Text style={styles.h2}>{set.name}</Text>
      <Text style={styles.muted}>{set.summary}</Text>
      {set.items.map((i) => (
        <Pressable key={i.category} onPress={() => void openPart(i.category, i.product.productId)} style={[styles.row, { gap: 12, alignItems: 'flex-start', borderTopWidth: 1, borderColor: '#f1f5f9', paddingTop: 10 }]}>
          <Photo uri={i.product.image} size={60} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: colors.text, lineHeight: 20 }}>{i.product.name}</Text>
            <Text style={[styles.price, { fontSize: 14 }]}>{formatBaht(i.product.price)}</Text>
            <Text style={{ fontSize: 12, lineHeight: 18, color: colors.muted }}>{i.reason}</Text>
          </View>
        </Pressable>
      ))}
      <Line label="รวมทั้งชุด" value={formatBaht(set.total)} />
      {budget > set.total ? <Line label="เหลือจากงบ" value={formatBaht(budget - set.total)} color={colors.success} /> : null}
      <Button title="ใช้ชุดนี้" style={{ height: 44 }} onPress={onUse} />
    </Card>
  );
}

const CHECK = {
  compatible: { icon: 'checkCircle', color: colors.success },
  warning: { icon: 'alertCircle', color: colors.warning },
  incompatible: { icon: 'xCircle', color: colors.danger },
} as const;

function Analysis({ result, onAdd }: { result: UpgradeAnalysis; onAdd: (slot: AdvisorSlot, part: UpgradePart) => void }) {
  const groups = [
    { title: 'แนะนำหลัก', items: result.recommendations.filter((r) => r.tier === 'primary') },
    { title: 'อัปเกรดลำดับถัดไป', items: result.recommendations.filter((r) => r.tier === 'sequential') },
  ];
  return (
    <Card style={{ gap: 12 }}>
      <Text style={styles.h2}>ผลการวิเคราะห์</Text>
      <Text style={{ color: colors.text, lineHeight: 22 }}>{result.insight}</Text>
      {result.checks.map((c) => (
        <View key={c.id} style={[styles.row, { gap: 8, alignItems: 'flex-start' }]}>
          <Icon name={CHECK[c.status].icon} size={18} color={CHECK[c.status].color} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600', color: colors.text }}>{c.title}</Text>
            <Text style={{ fontSize: 13, lineHeight: 19, color: colors.muted }}>{c.detail}</Text>
            {c.fix ? <Text style={{ fontSize: 13, lineHeight: 19, color: CHECK[c.status].color }}>{c.fix}</Text> : null}
          </View>
        </View>
      ))}
      {groups.map((g) =>
        g.items.length ? (
          <View key={g.title} style={{ gap: 10 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{g.title}</Text>
            {g.items.map((r) => (
              <Pressable key={`${r.category}-${r.product.productId}`} onPress={() => void openPart(r.category, r.product.productId)} style={[styles.row, { gap: 12, alignItems: 'flex-start' }]}>
                <Photo uri={r.product.image} size={60} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: 12, color: colors.muted }}>{LABEL[r.category]}</Text>
                  <Text style={{ color: colors.text, lineHeight: 20 }}>{r.product.name}</Text>
                  <Text style={[styles.price, { fontSize: 14 }]}>{formatBaht(r.product.price)}</Text>
                  {r.reasons.map((x) => (
                    <Text key={x} style={{ fontSize: 12, lineHeight: 18, color: colors.muted }}>{x}</Text>
                  ))}
                  <Pressable hitSlop={8} onPress={() => onAdd(r.category, r.product)}>
                    <Text style={{ color: colors.primary, fontWeight: '600', marginTop: 2 }}>เลือกชิ้นนี้</Text>
                  </Pressable>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null,
      )}
    </Card>
  );
}
