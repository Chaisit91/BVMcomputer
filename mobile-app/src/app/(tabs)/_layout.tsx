import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pop } from '../../components/motion';
import { Icon, type IconName } from '../../components/Icon';
import { colors } from '../../components/ui';
import { useCart } from '../../state/cart';

const icon =
  (name: IconName) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Pop on={focused}>
      <Icon name={name} color={color as string} size={22} />
    </Pop>
  );

export default function TabsLayout() {
  const { count } = useCart();
  // Taller than the default 49: Thai labels have vowels below the line that were cut off.
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        animation: 'shift',
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { borderTopColor: colors.border, height: 60 + bottom },
        tabBarLabelStyle: { fontSize: 11, lineHeight: 17 },
        headerTitleStyle: { color: colors.text, fontWeight: '800' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'หน้าแรก', headerShown: false, tabBarIcon: icon('home') }} />
      <Tabs.Screen name="categories" options={{ title: 'หมวดหมู่', tabBarIcon: icon('grid') }} />
      <Tabs.Screen name="advisor" options={{ title: 'AI จัดสเปค', tabBarIcon: icon('stars') }} />
      <Tabs.Screen
        name="cart"
        options={{ title: 'ตะกร้า', tabBarIcon: icon('shopping-cart'), tabBarBadge: count > 0 ? count : undefined, tabBarBadgeStyle: { backgroundColor: colors.primary } }}
      />
      <Tabs.Screen name="account" options={{ title: 'บัญชี', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
