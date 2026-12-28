import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Icon } from './Icon';
import type { Banner } from '../lib/types';
import { BannerImage } from './BannerImage';
import { Text } from './text';

/** Row of promo cards from the admin's banners: tag, title and link over the picture. A single card fills the row. */
export function PromoCards({ banners }: { banners: Banner[] }) {
  const { width } = useWindowDimensions();
  if (banners.length === 0) return null;
  const cardWidth = banners.length === 1 ? width - 32 : Math.min(320, width * 0.78);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth + 12} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
      {banners.map((b) => (
        <BannerImage key={b.id} banner={b} style={{ width: cardWidth, height: Math.round(cardWidth * 0.56), borderRadius: 16 }}>
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={{ flex: 1, justifyContent: 'flex-end', padding: 16, alignItems: 'flex-start' }}>
            {b.tag ? (
              <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 6 }}>
                <Text style={{ fontSize: 10, fontWeight: '700', color: '#fff' }}>{b.tag}</Text>
              </View>
            ) : null}
            <Text numberOfLines={2} style={{ fontSize: 17, fontWeight: '700', lineHeight: 23, color: '#fff' }}>
              {b.title}
            </Text>
            {b.subtitle ? <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>{b.subtitle}</Text> : null}
            {b.href ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 6 }}>
                <Text style={{ fontSize: 13, color: '#fff' }}>{b.linkLabel || 'ดูเพิ่มเติม'}</Text>
                <Icon name="chevron-right" size={13} color="#fff" />
              </View>
            ) : null}
          </LinearGradient>
        </BannerImage>
      ))}
    </ScrollView>
  );
}
