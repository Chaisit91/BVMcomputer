import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** The storefront's promo card strip (frontendweb/src/components/home/PromoCardsSection.tsx). */
const CARDS: {
  id: string;
  tag: string;
  heading: string;
  link: string;
  to: Href;
  icon: IconName;
  light?: boolean;
  colors: [string, string];
}[] = [
  { id: 'pc-builder', tag: 'PC BUILDER', heading: 'จัดสเปคคอม\nรับส่วนลดเพิ่ม', link: 'เริ่มจัดสเปคเลย', to: '/advisor', icon: 'hardware-chip-outline', colors: ['#18181B', '#27272A'] },
  { id: 'gpu-deal', tag: 'HOT DEAL', heading: 'การ์ดจอราคาพิเศษ\nลดสูงสุด 20%', link: 'ช้อปเลย', to: '/category/gpu', icon: 'game-controller-outline', colors: ['#DC2626', '#B91C1C'] },
  { id: 'installment', tag: '0% INSTALLMENT', heading: 'ผ่อน 0% นาน 10 ด.\nส่งฟรีทั่วประเทศ', link: 'ดูสินค้า', to: '/categories', icon: 'car-outline', light: true, colors: ['#F4F4F5', '#F4F4F5'] },
  { id: 'pc-upgrade', tag: 'PC UPGRADE', heading: 'อัปเกรดคอมเครื่องเดิม\nให้แรงขึ้นตรงจุด', link: 'ปรึกษา AI', to: '/advisor', icon: 'desktop-outline', colors: ['#18181B', '#27272A'] },
  { id: 'assembly-service', tag: 'SERVICE', heading: 'บริการประกอบคอม\nโดยทีมมืออาชีพ', link: 'ดูชิ้นส่วน', to: '/categories', icon: 'construct-outline', colors: ['#DC2626', '#B91C1C'] },
];

export function PromoCards() {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(300, width * 0.72);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={cardWidth + 12}
      decelerationRate="fast"
      contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
    >
      {CARDS.map((c) => {
        const text = c.light ? '#18181B' : '#fff';
        return (
          <Pressable key={c.id} onPress={() => router.push(c.to)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
            <LinearGradient
              colors={c.colors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: cardWidth,
                height: 132,
                borderRadius: 16,
                padding: 16,
                overflow: 'hidden',
                borderWidth: c.light ? 1 : 0,
                borderColor: '#E4E4E7',
              }}
            >
              <Ionicons
                name={c.icon}
                size={64}
                color={c.light ? 'rgba(220,38,38,0.2)' : 'rgba(255,255,255,0.25)'}
                style={{ position: 'absolute', right: 14, top: 34 }}
              />
              <View style={{ alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: c.light ? '#FEE2E2' : 'rgba(255,255,255,0.15)' }}>
                <Text style={{ fontSize: 10, fontWeight: '700', color: c.light ? '#DC2626' : '#fff', letterSpacing: 0.5 }}>{c.tag}</Text>
              </View>
              <Text style={{ marginTop: 8, fontSize: 16, fontWeight: '700', lineHeight: 22, color: text }}>{c.heading}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 'auto' }}>
                <Text style={{ fontSize: 12, color: text, opacity: 0.85 }}>{c.link}</Text>
                <Ionicons name="chevron-forward" size={12} color={text} />
              </View>
            </LinearGradient>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
