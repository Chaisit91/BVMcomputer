import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Pressable } from './motion';
import { orderBadge } from '../lib/orders';
import type { OrderSummary } from '../lib/types';
import { colors } from './ui';
import { Text } from './text';

export function OrderBadge({ order }: { order: OrderSummary }) {
  const badge = orderBadge(order);
  return (
    <View style={{ backgroundColor: badge.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ color: badge.text, fontSize: 12, fontWeight: '600' }}>{badge.label}</Text>
    </View>
  );
}

/** Asks before cancelling; nothing changes until the customer confirms. */
export function CancelLink({ noun, reference, warning, cancel, onDone }: { noun: string; reference: string; warning: string; cancel: () => Promise<unknown>; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await cancel();
      onDone();
    } catch (e) {
      Alert.alert('ยกเลิกไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
    } finally {
      setBusy(false);
    }
  };
  const ask = () =>
    Alert.alert(`ยืนยันยกเลิก${noun}นี้ใช่ไหม?`, `#${reference}\n${warning}`, [
      { text: 'ไม่ยกเลิก', style: 'cancel' },
      { text: 'ยืนยันยกเลิก', style: 'destructive', onPress: () => void run() },
    ]);
  return (
    <Pressable disabled={busy} onPress={ask} hitSlop={6} style={{ alignSelf: 'center', padding: 6, opacity: busy ? 0.5 : 1 }}>
      <Text style={{ color: colors.muted, fontSize: 13, textDecorationLine: 'underline' }}>{busy ? 'กำลังยกเลิก...' : `ยกเลิก${noun}`}</Text>
    </Pressable>
  );
}
