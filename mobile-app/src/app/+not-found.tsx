import { router, Stack } from 'expo-router';
import { Button, Empty } from '../components/ui';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'ไม่พบหน้านี้' }} />
      <Empty message="ไม่พบหน้าที่ต้องการ อาจถูกย้ายหรือลบไปแล้ว">
        <Button title="กลับหน้าแรก" onPress={() => router.replace('/')} />
      </Empty>
    </>
  );
}
