import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { Appear, Dots, Pressable } from '../../components/motion';
import { Icon } from '../../components/Icon';
import { ProductCard } from '../../components/ProductCard';
import { colors, styles } from '../../components/ui';
import { api } from '../../lib/api';
import { formatBaht } from '../../lib/format';
import { useAuth } from '../../state/auth';
import type { AdvisorAnswer, AdvisorMessage, AdvisorSlot, ProductSummary } from '../../lib/types';
import { Text, TextInput } from '../../components/text';

const SLOTS: { slot: AdvisorSlot; label: string; catalog: string[] }[] = [
  { slot: 'cpu', label: 'ซีพียู', catalog: ['cpu'] },
  { slot: 'motherboard', label: 'เมนบอร์ด', catalog: ['motherboard'] },
  { slot: 'gpu', label: 'การ์ดจอ', catalog: ['gpu'] },
  { slot: 'ram', label: 'แรม', catalog: ['ram'] },
  { slot: 'storage', label: 'หน่วยเก็บข้อมูล', catalog: ['storage'] },
  { slot: 'psu', label: 'พาวเวอร์ซัพพลาย', catalog: ['psu'] },
  { slot: 'case', label: 'เคส', catalog: ['case'] },
  { slot: 'cooling', label: 'ชุดระบายความร้อน', catalog: ['air-cooler', 'liquid-cooler', 'cooling'] },
];

const SUGGESTIONS = ['คอมเล่นเกม 1080p งบ 30,000', 'คอมทำงานเอกสาร งบ 15,000', 'คอมตัดต่อวิดีโอ งบ 50,000'];
const MAX_HISTORY = 30;

type Picked = { slot: AdvisorSlot; label: string; products: { product: ProductSummary; category: string }[] };

/** Turns the advisor's product ids into products, by loading each slot's catalog list. */
async function resolvePicks(proposal: NonNullable<AdvisorAnswer['proposal']>): Promise<Picked[]> {
  const needed = SLOTS.filter((s) => proposal.picks[s.slot]?.length);
  const lists = await Promise.all(
    needed.map(async (s) => {
      const catalogs = await Promise.all(
        s.catalog.map(async (c) => (await api.products(c).catch(() => [])).map((product) => ({ product, category: c }))),
      );
      const byId = new Map(catalogs.flat().map((row) => [row.product.id, row]));
      const products = proposal.picks[s.slot].map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => !!r);
      return { slot: s.slot, label: s.label, products: products.sort((a, b) => a.product.price - b.product.price) };
    }),
  );
  return lists.filter((l) => l.products.length);
}

export default function AdvisorScreen() {
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const [messages, setMessages] = useState<AdvisorMessage[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ usage: string; budget: number | null; slots: Picked[] } | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || thinking) return;
    // The AI is for members, as on the website. What was typed stays in the box.
    if (!user) {
      setInput(content);
      router.push('/login');
      return;
    }
    const next = [...messages, { role: 'user' as const, content }].slice(-MAX_HISTORY);
    // The backend wants the conversation to start with the customer.
    while (next.length && next[0].role !== 'user') next.shift();
    setMessages(next);
    setInput('');
    setError(null);
    setThinking(true);
    try {
      const answer = await api.advisor(next);
      setMessages((m) => [...m, { role: 'assistant', content: answer.reply }]);
      if (answer.proposal) {
        const slots = await resolvePicks(answer.proposal);
        setPicked({ usage: answer.proposal.usage, budget: answer.proposal.budget, slots });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI ตอบไม่สำเร็จ กรุณาลองใหม่');
      setMessages((m) => m.slice(0, -1));
      setInput(content);
    } finally {
      setThinking(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const reset = () => {
    setMessages([]);
    setPicked(null);
    setError(null);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView
        ref={scroll}
        style={styles.screen}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        {messages.length === 0 ? (
          <View style={[styles.card, { gap: 10 }]}>
            <Text style={styles.h2}>ผู้ช่วยจัดสเปคคอม</Text>
            <Text style={styles.muted}>บอกว่าจะใช้คอมทำอะไรและงบเท่าไร AI จะคัดชิ้นส่วนจากสินค้าในร้านที่ประกอบด้วยกันได้จริง</Text>
            {SUGGESTIONS.map((s) => (
              <Pressable key={s} onPress={() => send(s)} style={{ padding: 10, borderRadius: 10, backgroundColor: colors.primarySoft }}>
                <Text style={{ color: colors.primary }}>{s}</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Pressable onPress={reset} style={[styles.row, { alignSelf: 'flex-end', gap: 4 }]}>
            <Icon name="refresh-cw" size={14} color={colors.muted} />
            <Text style={styles.muted}>เริ่มใหม่</Text>
          </Pressable>
        )}

        {messages.map((m, i) => (
          <Appear
            key={i}
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '85%',
              padding: 12,
              borderRadius: 14,
              backgroundColor: m.role === 'user' ? colors.primary : colors.card,
              borderWidth: m.role === 'user' ? 0 : 1,
              borderColor: colors.border,
            }}
          >
            <Text style={{ color: m.role === 'user' ? '#fff' : colors.text, lineHeight: 21 }}>{m.content}</Text>
          </Appear>
        ))}

        {thinking ? (
          <View style={[styles.row, { gap: 8, padding: 8 }]}>
            <Dots color={colors.primary} />
            <Text style={styles.muted}>AI กำลังคัดสเปค อาจใช้เวลาสักครู่…</Text>
          </View>
        ) : null}
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}

        {picked?.slots.length ? (
          <Appear style={{ gap: 12, marginTop: 8 }}>
            <View style={[styles.card, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.h2, { color: colors.primaryDark }]}>ชิ้นส่วนที่ AI คัดให้</Text>
              <Text style={{ color: colors.primaryDark }}>
                {picked.usage}
                {picked.budget ? ` · งบ ${formatBaht(picked.budget)}` : ''}
              </Text>
              <Text style={[styles.muted, { marginTop: 4 }]}>แตะสินค้าเพื่อดูรายละเอียดและใส่ตะกร้า เลือกหมวดละ 1 ชิ้น</Text>
            </View>
            {picked.slots.map((s) => (
              <View key={s.slot}>
                <Text style={[styles.h2, { fontSize: 16, marginBottom: 8 }]}>
                  {s.label} <Text style={styles.muted}>({s.products.length} รุ่น)</Text>
                </Text>
                <FlatList
                  horizontal
                  data={s.products}
                  keyExtractor={(r) => r.product.id}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 10 }}
                  renderItem={({ item }) => (
                    <ProductCard product={item.product} category={item.category} width={Math.min(170, width / 2.4)} />
                  )}
                />
              </View>
            ))}
          </Appear>
        ) : null}
      </ScrollView>

      <View style={[styles.row, { gap: 8, padding: 10, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.card }]}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="พิมพ์ข้อความถึง AI"
          placeholderTextColor={colors.muted}
          style={[styles.input, { flex: 1, maxHeight: 110 }]}
          multiline
          maxLength={2000}
        />
        <Pressable
          onPress={() => send(input)}
          disabled={thinking || !input.trim()}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: thinking || !input.trim() ? 0.4 : 1,
          }}
        >
          <Icon name="send" size={18} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
