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
            <Stack.Screen name="(products)/category/[slug]" options={{ title: 'สินค้า' }} />
            <Stack.Screen name="(products)/product/[category]/[id]" options={{ title: 'รายละเอียดสินค้า' }} />
            <Stack.Screen name="(products)/search" options={{ title: 'ค้นหาสินค้า' }} />
            <Stack.Screen name="(checkout)/checkout" options={{ title: 'ชำระเงิน' }} />
            <Stack.Screen name="(checkout)/payment/[orderId]" options={{ title: 'ชำระเงินด้วย QR' }} />
            <Stack.Screen name="(account)/orders/[id]" options={{ title: 'รายละเอียดคำสั่งซื้อ' }} />
            <Stack.Screen name="(auth)/login" options={{ title: 'เข้าสู่ระบบ', presentation: 'modal' }} />
            <Stack.Screen name="(auth)/forgot-password" options={{ title: 'ลืมรหัสผ่าน', presentation: 'modal' }} />
            <Stack.Screen name="(auth)/register" options={{ title: 'สมัครสมาชิก', presentation: 'modal' }} />
          </Stack>
        </CartProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
