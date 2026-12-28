import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Pressable } from './motion';
import { formatBaht } from '../lib/format';
import type { SpecialDeal } from '../lib/types';
import { colors, styles } from './ui';
import { Text } from './text';

/** Seconds since this screen's deals were loaded; one timer for the whole row. */
export function useElapsedSeconds(loadedAt: unknown): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    setElapsed(0);
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [loadedAt]);
  return elapsed;
}

/** "HH:MM:SS", or null for a deal without an end time. */
function countdown(seconds: number | null, elapsed: number): string | null {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return null;
  const left = Math.max(0, Math.floor(seconds - elapsed));
  return [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

export function DealCard({ deal, elapsed, width }: { deal: SpecialDeal; elapsed: number; width?: number }) {
  const left = countdown(deal.endsInSeconds, elapsed);
  return (
    <Pressable
      disabled={!deal.categorySlug}
      onPress={() => router.push(`/product/${deal.categorySlug}/${deal.id}`)}
      style={({ pressed }) => [styles.card, width ? { width } : { flex: 1, maxWidth: '50%' }, { padding: 10, gap: 6, opacity: pressed ? 0.9 : 1 }]}
    >
      <Image source={deal.image ? { uri: deal.image } : null} style={{ width: '100%', aspectRatio: 1 }} contentFit="contain" transition={250} />
      <View style={{ position: 'absolute', top: 10, left: 10, backgroundColor: colors.primary, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>-{deal.discountPercent}%</Text>
      </View>
      <Text numberOfLines={2} style={{ fontSize: 13, fontWeight: '600', color: colors.text, minHeight: 36, lineHeight: 18 }}>
        {deal.name}
      </Text>
      <View>
        <Text style={[styles.price, { fontSize: 16 }]}>{formatBaht(deal.price)}</Text>
        <Text style={{ fontSize: 12, color: colors.muted, textDecorationLine: 'line-through' }}>{formatBaht(deal.originalPrice)}</Text>
      </View>
      <View style={{ height: 5, borderRadius: 3, backgroundColor: '#f1f5f9', overflow: 'hidden' }}>
        <View style={{ height: 5, width: `${deal.soldPercent}%`, backgroundColor: colors.primary }} />
      </View>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Text style={{ fontSize: 11, color: colors.muted }}>เหลือ {deal.stockLeft} ชิ้น</Text>
        {left ? <Text style={{ fontSize: 11, fontWeight: '600', color: colors.primary, fontVariant: ['tabular-nums'] }}>{left}</Text> : null}
      </View>
    </Pressable>
  );
}
