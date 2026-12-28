import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SVG_ICONS } from './iconPaths';

type SvgName = keyof typeof SVG_ICONS;
export type IconName = SvgName | ComponentProps<typeof Feather>['name'];

/** Buttons and arrows from Feather, solid marks from Bootstrap Icons, as on the storefront. Categories have their own: CategoryIcon. */
export function Icon({ name, size, color, style }: { name: IconName; size: number; color: string; style?: StyleProp<ViewStyle> }) {
  if (!(name in SVG_ICONS)) return <Feather name={name as ComponentProps<typeof Feather>['name']} size={size} color={color} style={style as StyleProp<TextStyle>} />;
  const icon: { box: number; paths: { d: string; e?: boolean }[] } = SVG_ICONS[name as SvgName];
  return (
    <View style={style}>
      <Svg width={size} height={size} viewBox={`0 0 ${icon.box} ${icon.box}`}>
        {icon.paths.map((p) => (
          <Path key={p.d} d={p.d} fill={color} fillRule={p.e ? 'evenodd' : 'nonzero'} />
        ))}
      </Svg>
    </View>
  );
}
