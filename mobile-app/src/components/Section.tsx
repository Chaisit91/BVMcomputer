import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Pressable } from './motion';
import { Icon, type IconName } from './Icon';
import { colors } from './ui';
import { Text } from './text';

/** Section heading as on the storefront: red icon or red bar, bold title, red "ดูทั้งหมด →" on the right. */
export function SectionHeader({ title, icon, onSeeAll, extra }: { title: string; icon?: IconName; onSeeAll?: () => void; extra?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
        {icon ? (
          <Icon name={icon} size={20} color={colors.primary} />
        ) : (
          <View style={{ width: 4, height: 18, borderRadius: 2, backgroundColor: colors.primary }} />
        )}
        <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: 18, fontWeight: '800', color: colors.text }}>{title}</Text>
        {extra}
      </View>
      {onSeeAll ? (
        <Pressable hitSlop={8} onPress={onSeeAll} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '600' }}>ดูทั้งหมด</Text>
          <Icon name="arrow-right" size={13} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}
