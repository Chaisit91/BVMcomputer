import { View } from 'react-native';
import { colors } from './ui';
import { Text } from './text';

/** The storefront's mark: a red rounded "B" tile, then BVM (ink) + COMPUTER (red). */
export function Logo({ dark = false, size = 20 }: { dark?: boolean; size?: number }) {
  const tile = size * 1.5;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      <View
        style={{
          width: tile,
          height: tile,
          borderRadius: tile * 0.28,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.85 }}>B</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1, fontSize: size, fontWeight: '800', color: dark ? '#fff' : colors.ink, letterSpacing: -0.3 }}>
        BVM <Text style={{ color: colors.primary }}>COMPUTER</Text>
      </Text>
    </View>
  );
}
