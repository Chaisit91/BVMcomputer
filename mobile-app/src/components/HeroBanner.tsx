import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View, useWindowDimensions, type ListViewToken } from 'react-native';
import { colors } from './ui';

/**
 * The storefront's hero carousel (frontendweb/src/components/home/HeroBanner.tsx):
 * the same seven slides and gradients, auto-advancing every 5 s, with the red
 * capsule marking the current slide. The web draws the gradient only; on the
 * phone each slide also shows its title.
 */
const SLIDES: { id: string; title: string; colors: [string, string, string] }[] = [
  { id: 'slide-1', title: 'คอมแรง เล่นลื่น ไม่มีสะดุด', colors: ['#2e1065', '#581c87', '#701a75'] },
  { id: 'slide-2', title: 'จัดสเปกคอม ตามใจคุณ', colors: ['#0b1220', '#082f49', '#164e63'] },
  { id: 'slide-3', title: 'ดีลพิเศษ ลดสูงสุด 40%', colors: ['#b3000f', '#881337', '#7c2d12'] },
  { id: 'slide-4', title: 'บริการประกอบคอม โดยทีมมืออาชีพ', colors: ['#022c22', '#134e4a', '#0b1220'] },
  { id: 'slide-5', title: 'ผ่อน 0% สูงสุด 10 เดือน', colors: ['#451a03', '#92400e', '#a16207'] },
  { id: 'slide-6', title: 'สินค้าใหม่ประจำเดือน', colors: ['#172554', '#312e81', '#1d4ed8'] },
  { id: 'slide-7', title: 'ส่งฟรีทั่วไทย เมื่อซื้อครบ 5,000 บาท', colors: ['#09090b', '#1e293b', '#52525b'] },
];

const AUTO_PLAY_MS = 5000;
const SIDE = 16;

export function HeroBanner() {
  const { width } = useWindowDimensions();
  const slideWidth = width - SIDE * 2;
  const height = Math.round(slideWidth * 0.52);
  const [active, setActive] = useState(0);
  const list = useRef<FlatList<(typeof SLIDES)[number]>>(null);

  const onViewable = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems[0];
    if (first?.index != null) setActive(first.index);
  }).current;

  // Restarts the 5 s countdown after every slide change, manual or automatic.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = (active + 1) % SLIDES.length;
      list.current?.scrollToOffset({ offset: next * slideWidth, animated: true });
      setActive(next);
    }, AUTO_PLAY_MS);
    return () => clearTimeout(timer);
  }, [active, slideWidth]);

  return (
    <View style={{ marginHorizontal: SIDE, borderRadius: 16, overflow: 'hidden', height }}>
      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.id}
        getItemLayout={(_, index) => ({ length: slideWidth, offset: slideWidth * index, index })}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item }) => (
          <LinearGradient colors={item.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: slideWidth, height }}>
            {/* Soft light blobs, as on the web banner. */}
            <View style={{ position: 'absolute', right: -48, top: -48, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.10)' }} />
            <View style={{ position: 'absolute', left: '30%', bottom: -80, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.05)' }} />
            <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 22, paddingBottom: 16 }}>
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', lineHeight: 30, maxWidth: '85%' }}>{item.title}</Text>
            </View>
          </LinearGradient>
        )}
      />
      <View style={{ position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row', gap: 6 }}>
        {SLIDES.map((s, i) => (
          <Pressable
            key={s.id}
            hitSlop={6}
            accessibilityLabel={`ไปที่แบนเนอร์ที่ ${i + 1}`}
            onPress={() => {
              list.current?.scrollToOffset({ offset: i * slideWidth, animated: true });
              setActive(i);
            }}
            style={{
              width: i === active ? 22 : 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: i === active ? colors.primary : 'rgba(255,255,255,0.6)',
            }}
          />
        ))}
      </View>
    </View>
  );
}
