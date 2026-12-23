import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { colors } from '../../components/ui';
import { useCart } from '../../state/cart';

type IconName = ComponentProps<typeof Ionicons>['name'];

const icon =
  (name: IconName) =>
  ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={color as string} size={size} />;

export default function TabsLayout() {
  const { count } = useCart();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { borderTopColor: colors.border },
        headerTitleStyle: { color: colors.text, fontWeight: '800' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'หน้าแรก', headerShown: false, tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="categories" options={{ title: 'หมวดหมู่', tabBarIcon: icon('grid-outline') }} />
      <Tabs.Screen name="advisor" options={{ title: 'AI จัดสเปค', tabBarIcon: icon('sparkles-outline') }} />
      <Tabs.Screen
        name="cart"
        options={{ title: 'ตะกร้า', tabBarIcon: icon('cart-outline'), tabBarBadge: count > 0 ? count : undefined, tabBarBadgeStyle: { backgroundColor: colors.primary } }}
      />
      <Tabs.Screen name="account" options={{ title: 'บัญชี', tabBarIcon: icon('person-outline') }} />
    </Tabs>
  );
}
