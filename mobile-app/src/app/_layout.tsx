import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../components/ui';
import { AuthProvider } from '../state/auth';
import { CartProvider } from '../state/cart';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <CartProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerTintColor: colors.primary,
              headerTitleStyle: { color: colors.text },
              headerBackButtonDisplayMode: 'minimal',
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="category/[slug]" options={{ title: 'สินค้า' }} />
            <Stack.Screen name="product/[category]/[id]" options={{ title: 'รายละเอียดสินค้า' }} />
            <Stack.Screen name="search" options={{ title: 'ค้นหาสินค้า' }} />
            <Stack.Screen name="checkout" options={{ title: 'ชำระเงิน' }} />
            <Stack.Screen name="payment/[orderId]" options={{ title: 'ชำระเงินด้วย QR' }} />
            <Stack.Screen name="orders/[id]" options={{ title: 'รายละเอียดคำสั่งซื้อ' }} />
            <Stack.Screen name="login" options={{ title: 'เข้าสู่ระบบ', presentation: 'modal' }} />
            <Stack.Screen name="register" options={{ title: 'สมัครสมาชิก', presentation: 'modal' }} />
          </Stack>
        </CartProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
