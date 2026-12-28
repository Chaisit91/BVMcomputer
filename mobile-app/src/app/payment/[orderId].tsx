import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Appear } from '../../components/motion';
import { Icon } from '../../components/Icon';
import { Button, Card, colors, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import { formatBaht, formatDate } from '../../lib/format';
import { useAuth } from '../../state/auth';
import { Text } from '../../components/text';

const POLL_MS = 15_000;
/** Longest side of the slip after shrinking — still sharp enough to read every digit. */
const SLIP_MAX_SIDE = 1600;

/** Shrinks a phone photo to a JPEG of at most SLIP_MAX_SIDE px, so uploads stay small. */
async function shrinkSlip(asset: ImagePicker.ImagePickerAsset): Promise<{ uri: string; name: string; type: string }> {
  try {
    const context = ImageManipulator.manipulate(asset.uri);
    const longest = Math.max(asset.width, asset.height);
    if (longest > SLIP_MAX_SIDE) {
      context.resize(asset.width >= asset.height ? { width: SLIP_MAX_SIDE } : { height: SLIP_MAX_SIDE });
    }
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
    return { uri: saved.uri, name: 'slip.jpg', type: 'image/jpeg' };
  } catch {
    // Couldn't re-encode (unusual format) — send the original; the backend takes up to 10 MB.
    return { uri: asset.uri, name: asset.fileName ?? 'slip.jpg', type: asset.mimeType ?? 'image/jpeg' };
  }
}

export default function PaymentScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { user } = useAuth();
  const { data: info, error, loading, reload } = useLoad(() => api.payment(orderId), [orderId]);
  const [picked, setPicked] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [uploading, setUploading] = useState(false);

  // Check every 15 s while unpaid, so the page turns "paid" once the shop confirms.
  const waiting = !!info && info.paymentStatus !== 'paid' && !info.cancelled;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(reload, POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);

  if (!user) return <Redirect href="/login" />;
  if (loading && !info) return <Loading />;
  if (error && !info) return <ErrorState message={error} onRetry={reload} />;
  if (!info) return <ErrorState message="ไม่พบคำสั่งซื้อ" />;

  const pickSlip = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 });
    if (!result.canceled && result.assets[0]) setPicked(result.assets[0]);
  };

  const sendSlip = async () => {
    if (!picked) return;
    setUploading(true);
    try {
      await api.uploadSlip(orderId, await shrinkSlip(picked));
      setPicked(null);
      reload();
      Alert.alert('ส่งสลิปแล้ว', 'ร้านจะตรวจสอบและยืนยันการชำระเงินโดยเร็ว');
    } catch (e) {
      Alert.alert('ส่งสลิปไม่สำเร็จ', e instanceof Error ? e.message : 'กรุณาลองใหม่');
    } finally {
      setUploading(false);
    }
  };

  const header = (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Text style={styles.muted}>คำสั่งซื้อ {info.orderNumber}</Text>
      <Text style={[styles.price, { fontSize: 28 }]}>{formatBaht(info.amount)}</Text>
    </View>
  );

  if (info.paymentStatus === 'paid' || info.cancelled) {
    const paid = info.paymentStatus === 'paid';
    return (
      <View style={[styles.center, { gap: 16 }]}>
        <Icon name={paid ? 'checkCircle' : 'xCircle'} size={72} color={paid ? colors.success : colors.danger} />
        <Text style={styles.h1}>{paid ? 'ชำระเงินเรียบร้อยแล้ว' : 'คำสั่งซื้อนี้ถูกยกเลิกแล้ว'}</Text>
        {header}
        <Button title="ดูคำสั่งซื้อ" onPress={() => router.replace(`/orders/${orderId}`)} />
      </View>
    );
  }

  return (
    <Appear style={{ flex: 1 }}>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: 16, gap: 16 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
    >
      <Card style={{ alignItems: 'center', gap: 12 }}>
        {header}
        {info.promptpay ? (
          <>
            <View style={{ padding: 12, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: colors.border }}>
              <QRCode value={info.promptpay.payload} size={232} />
            </View>
            <Text style={{ color: colors.text, fontWeight: '600' }}>{info.promptpay.accountName}</Text>
            <Text style={styles.muted}>พร้อมเพย์ {info.promptpay.accountId}</Text>
            <View style={{ alignSelf: 'stretch', gap: 4 }}>
              <Text style={styles.muted}>1. แคปหน้าจอนี้ หรือเปิดแอปธนาคารแล้วสแกน QR</Text>
              <Text style={styles.muted}>2. ตรวจชื่อบัญชีและยอดเงินให้ตรง แล้วกดยืนยัน</Text>
              <Text style={styles.muted}>3. แนบสลิปด้านล่าง ร้านจะยืนยันการชำระเงินให้</Text>
            </View>
          </>
        ) : (
          <View style={{ backgroundColor: colors.warningSoft, padding: 12, borderRadius: 10 }}>
            <Text style={{ color: colors.warning }}>ร้านยังไม่ได้ตั้งค่าบัญชีพร้อมเพย์ กรุณาติดต่อร้านเพื่อชำระเงิน</Text>
          </View>
        )}
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={styles.h2}>แนบสลิปการโอนเงิน</Text>
        {info.slip ? (
          <View style={{ gap: 8 }}>
            <View style={[styles.row, { gap: 6 }]}>
              <Icon name="clock" size={18} color={colors.warning} />
              <Text style={{ color: colors.warning, flex: 1 }}>
                ส่งสลิปแล้ว{info.slip.uploadedAt ? ` (${formatDate(info.slip.uploadedAt)})` : ''} รอร้านตรวจสอบ
              </Text>
            </View>
            <Image source={{ uri: info.slip.url }} style={{ width: '100%', height: 260, borderRadius: 8 }} contentFit="contain" transition={250} />
          </View>
        ) : null}

        {picked ? (
          <Image source={{ uri: picked.uri }} style={{ width: '100%', height: 260, borderRadius: 8 }} contentFit="contain" transition={250} />
        ) : null}

        {picked ? (
          <View style={[styles.row, { gap: 12 }]}>
            <Button title="ยกเลิก" variant="outline" style={{ flex: 1 }} onPress={() => setPicked(null)} disabled={uploading} />
            <Button title="ส่งสลิป" style={{ flex: 1 }} onPress={sendSlip} loading={uploading} />
          </View>
        ) : (
          <Button title={info.slip ? 'ส่งสลิปใหม่' : 'เลือกรูปสลิป'} variant="outline" onPress={pickSlip} />
        )}
      </Card>
    </ScrollView>
    </Appear>
  );
}
