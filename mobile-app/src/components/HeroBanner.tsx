import { useEffect, useRef, useState } from 'react';
import { FlatList, View, useWindowDimensions, type ListViewToken } from 'react-native';
import { Pressable } from './motion';
import type { Banner } from '../lib/types';
import { BannerImage } from './BannerImage';
import { colors } from './ui';

const AUTO_PLAY_MS = 5000;
const SIDE = 16;

/** The storefront's hero carousel: the admin's "hero" banners, moving on every 5 s. */
export function HeroBanner({ slides }: { slides: Banner[] }) {
  const { width } = useWindowDimensions();
  const slideWidth = width - SIDE * 2;
  const height = Math.round(slideWidth * 0.52);
  const [active, setActive] = useState(0);
  const list = useRef<FlatList<Banner>>(null);

  const onViewable = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems[0];
    if (first?.index != null) setActive(first.index);
  }).current;

  // Restarts the 5 s countdown after every slide change, manual or automatic.
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setTimeout(() => {
      const next = (active + 1) % slides.length;
      list.current?.scrollToOffset({ offset: next * slideWidth, animated: true });
      setActive(next);
    }, AUTO_PLAY_MS);
    return () => clearTimeout(timer);
  }, [active, slideWidth, slides.length]);

  if (slides.length === 0) return null;
  return (
    <View style={{ marginHorizontal: SIDE, borderRadius: 16, overflow: 'hidden', height }}>
      <FlatList
        ref={list}
        data={slides}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.id}
        getItemLayout={(_, index) => ({ length: slideWidth, offset: slideWidth * index, index })}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item }) => <BannerImage banner={item} style={{ width: slideWidth, height }} />}
      />
      <View style={{ position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row', gap: 6 }}>
        {slides.length > 1 && slides.map((s, i) => (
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
