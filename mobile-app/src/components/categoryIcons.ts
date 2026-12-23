import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Icon per category slug (the API's `icon` field groups the coolers under "cooling"). */
export const CATEGORY_ICONS: Record<string, IconName> = {
  cpu: 'hardware-chip-outline',
  gpu: 'game-controller-outline',
  motherboard: 'grid-outline',
  ram: 'albums-outline',
  storage: 'server-outline',
  psu: 'flash-outline',
  case: 'cube-outline',
  'air-cooler': 'snow-outline',
  'liquid-cooler': 'water-outline',
  cooling: 'sync-outline',
  'desktop-pc': 'desktop-outline',
  'pc-sets': 'pricetags-outline',
};
