import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import type { StyleProp, TextStyle } from 'react-native';

type Glyph = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Solid Material icons for the shop's categories and its two services: they stay readable where thin outlines don't. */
const GLYPHS: Record<string, Glyph> = {
  build: 'tools',
  upgrade: 'rocket-launch',
  cpu: 'memory', // drawn as a processor, despite its name
  gpu: 'expansion-card',
  motherboard: 'developer-board',
  storage: 'harddisk',
  psu: 'power-plug',
  case: 'desktop-tower',
  'air-cooler': 'weather-windy',
  'liquid-cooler': 'water',
  cooling: 'fan',
  'pc-sets': 'desktop-tower-monitor',
};

/** `slug` is a category slug, or 'build' / 'upgrade'. */
export function CategoryIcon({ slug, size, color, style }: { slug: string; size: number; color: string; style?: StyleProp<TextStyle> }) {
  // Material has no memory stick; Font Awesome's is as solid.
  if (slug === 'ram') return <FontAwesome5 name="memory" size={size * 0.8} color={color} style={[{ height: size, lineHeight: size }, style]} />;
  return <MaterialCommunityIcons name={GLYPHS[slug] ?? 'tag'} size={size} color={color} style={style} />;
}
