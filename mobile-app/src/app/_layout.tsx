import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../components/ui';
import { AuthProvider } from '../state/auth';
import { CartProvider } from '../state/cart';
import { WishlistProvider } from '../state/wishlist';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <CartProvider>
        <WishlistProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerTintColor: colors.primary,
              // From iOS 26 the header is see-through by default and screens start underneath it,
              // which put the search field behind the title. Keep it solid, with content below.
              headerTransparent: false,
              headerStyle: { backgroundColor: '#fff' },
              headerTitleStyle: { color: colors.text },
              headerBackButtonDisplayMode: 'minimal',
              // iOS keeps its own slide; Android gets the same one instead of a plain fade.
              animation: 'ios_from_right',
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(products)/category/[slug]" options={{ title: 'สินค้า' }} />
            <Stack.Screen name="(products)/product/[category]/[id]" options={{ title: 'รายละเอียดสินค้า' }} />
            <Stack.Screen name="list/[kind]" options={{ title: 'สินค้า' }} />
            <Stack.Screen name="articles/index" options={{ title: 'บทความและรีวิว' }} />
            <Stack.Screen name="articles/[slug]" options={{ title: 'บทความ' }} />
            <Stack.Screen name="build" options={{ title: 'จัดสเปคคอม' }} />
            <Stack.Screen name="upgrade" options={{ title: 'อัปเกรดคอม' }} />
            <Stack.Screen name="(products)/search" options={{ title: 'ค้นหาสินค้า', animation: 'fade_from_bottom' }} />
            <Stack.Screen name="(checkout)/checkout" options={{ title: 'ชำระเงิน' }} />
            <Stack.Screen name="(checkout)/payment/[orderId]" options={{ title: 'ชำระเงินด้วย QR' }} />
            <Stack.Screen name="(account)/orders/[id]" options={{ title: 'รายละเอียดคำสั่งซื้อ' }} />
            <Stack.Screen name="(auth)/login" options={{ title: 'เข้าสู่ระบบ', presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="(auth)/register" options={{ title: 'สมัครสมาชิก', presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="(auth)/forgot-password" options={{ title: 'ลืมรหัสผ่าน', presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="(account)/profile" options={{ title: 'ข้อมูลส่วนตัว' }} />
            <Stack.Screen name="(account)/addresses" options={{ title: 'ที่อยู่สำหรับจัดส่ง' }} />
            <Stack.Screen name="(account)/tax-addresses" options={{ title: 'ที่อยู่ออกใบกำกับภาษี' }} />
            <Stack.Screen name="(account)/wishlist" options={{ title: 'สินค้าที่ถูกใจ' }} />
            <Stack.Screen name="(account)/chat" options={{ title: 'แชทกับแอดมิน' }} />
            <Stack.Screen name="info/[page]" options={{ title: '' }} />
          </Stack>
        </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
