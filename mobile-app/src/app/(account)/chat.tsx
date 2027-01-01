import { Image } from 'expo-image';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Redirect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, KeyboardAvoidingView, Linking, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { Appear, Pressable } from '../../components/motion';
import { Text, TextInput } from '../../components/text';
import { colors, ErrorState, Loading, styles } from '../../components/ui';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { pickImage, shrinkImage } from '../../lib/pickImage';
import type { ChatMessage, SupportStatus } from '../../lib/types';
import { useAuth } from '../../state/auth';

const POLL_MS = 8_000;
/** A message on its way, or one that didn't get there; kept apart from what the server has confirmed. */
type Outgoing = { key: string; text: string; image?: ImagePickerAsset; error?: string };
type Row = { key: string; message?: ChatMessage; outgoing?: Outgoing };

const merge = (old: ChatMessage[], more: ChatMessage[]) => [...old, ...more.filter((m) => !old.some((o) => o.id === m.id))];

export default function ChatScreen() {
  const { user, ready } = useAuth();
  if (!ready) return <Loading />;
  if (!user) return <Redirect href="/login" />;
  // A new customer starts with an empty window.
  return <Chat key={user.id} />;
}

/** The same conversation as the chat window on the storefront. */
function Chat() {
  const insets = useSafeAreaInsets();
  const [conversation, setConversation] = useState<string | null>(null);
  const [status, setStatus] = useState<SupportStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [outbox, setOutbox] = useState<Outgoing[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [image, setImage] = useState<ImagePickerAsset | null>(null);
  const lastId = useRef<string | undefined>(undefined);
  lastId.current = messages[messages.length - 1]?.id;

  const connect = useCallback(async () => {
    setError(null);
    try {
      const [support, { id }] = await Promise.all([api.supportStatus(), api.openConversation()]);
      setMessages(await api.chatMessages(id));
      setStatus(support);
      setConversation(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'เชื่อมต่อแชทไม่สำเร็จ');
    }
  }, []);
  useEffect(() => void connect(), [connect]);

  useEffect(() => {
    if (!conversation) return;
    let alive = true;
    const poll = () => {
      if (AppState.currentState === 'background') return;
      api.chatMessages(conversation, lastId.current).then((more) => alive && more.length && setMessages((m) => merge(m, more)), () => {});
      api.supportStatus().then((s) => alive && setStatus(s), () => {});
    };
    const timer = setInterval(poll, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [conversation]);

  const deliver = async (out: Outgoing) => {
    if (!conversation) return;
    setOutbox((list) => [...list.filter((o) => o.key !== out.key), { ...out, error: undefined }]);
    try {
      const sent = await api.sendChat(conversation, out.text, out.image && (await shrinkImage(out.image)));
      setMessages((m) => merge(m, [sent]));
      setOutbox((list) => list.filter((o) => o.key !== out.key));
    } catch (e) {
      const reason = e instanceof Error ? e.message : 'ส่งไม่สำเร็จ';
      setOutbox((list) => list.map((o) => (o.key === out.key ? { ...o, error: reason } : o)));
    }
  };
  const canSend = !!draft.trim() || !!image;
  const send = () => {
    if (!canSend) return;
    void deliver({ key: `out-${Date.now()}`, text: draft.trim(), image: image ?? undefined });
    setDraft('');
    setImage(null);
  };

  if (!conversation) return error ? <ErrorState message={error} onRetry={() => void connect()} /> : <Loading label="กำลังเชื่อมต่อแชท" />;

  const rows: Row[] = [...messages.map((m) => ({ key: m.id, message: m })), ...outbox.map((o) => ({ key: o.key, outgoing: o }))].reverse();
  const online = status?.availability === 'online';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <View style={[styles.row, { gap: 8, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: colors.border }]}>
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: online ? colors.success : colors.muted }} />
        <Text style={[styles.muted, { flex: 1 }]}>
          {online ? `แอดมินออนไลน์${status?.replyTimeMinutes ? ` ตอบกลับภายในประมาณ ${status.replyTimeMinutes} นาที` : ''}` : 'แอดมินไม่อยู่ ฝากข้อความไว้ได้ เราจะตอบกลับโดยเร็ว'}
        </Text>
      </View>
      <FlatList
        inverted
        style={styles.screen}
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        ListFooterComponent={<Bubble mine={false}><Text style={{ color: colors.text, lineHeight: 21 }}>สวัสดีครับ ต้องการสอบถามเรื่องอะไร พิมพ์ไว้ได้เลยครับ</Text></Bubble>}
        renderItem={({ item }) => (item.message ? <Message message={item.message} /> : item.outgoing ? <Sending out={item.outgoing} onRetry={() => void deliver(item.outgoing!)} /> : null)}
      />
      {image ? (
        <View style={[styles.row, { gap: 10, padding: 10, backgroundColor: '#fff' }]}>
          <Image source={{ uri: image.uri }} style={{ width: 56, height: 56, borderRadius: 8 }} contentFit="cover" />
          <Pressable onPress={() => setImage(null)} hitSlop={10}>
            <Text style={{ color: colors.danger }}>เอารูปออก</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={[styles.row, { gap: 8, padding: 10, paddingBottom: 10 + insets.bottom, borderTopWidth: 1, borderColor: colors.border, backgroundColor: '#fff' }]}>
        <Pressable accessibilityLabel="แนบรูป" hitSlop={8} onPress={() => void pickImage().then((a) => a && setImage(a))} style={{ padding: 6 }}>
          <Icon name="image" size={24} color={colors.muted} />
        </Pressable>
        <TextInput value={draft} onChangeText={setDraft} placeholder="พิมพ์ข้อความ" placeholderTextColor={colors.muted} multiline maxLength={1000} style={[styles.input, { flex: 1, maxHeight: 110 }]} />
        <Pressable
          accessibilityLabel="ส่งข้อความ"
          onPress={send}
          disabled={!canSend}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: canSend ? 1 : 0.4 }}
        >
          <Icon name="send" size={18} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ mine, children }: { mine: boolean; children: React.ReactNode }) {
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', padding: 12, gap: 6, borderRadius: 16, backgroundColor: mine ? '#fee2e2' : '#fff', borderWidth: mine ? 0 : 1, borderColor: colors.border }}>{children}</View>
  );
}

function Message({ message }: { message: ChatMessage }) {
  const mine = message.sender === 'customer';
  return (
    <Appear style={{ gap: 3 }}>
      <Bubble mine={mine}>
        {message.spec ? (
          <>
            <Text style={{ fontWeight: '700', color: colors.text }}>ข้อมูลสเปคคอมของฉัน</Text>
            {message.spec.map((s) => (
              <Text key={s.field} style={{ fontSize: 13, lineHeight: 19, color: colors.text }}>{s.label}: {s.value}</Text>
            ))}
          </>
        ) : null}
        {message.text ? <Text selectable style={{ color: colors.text, lineHeight: 21 }}>{message.text}</Text> : null}
        {message.attachments?.map((a) => (
          <Pressable key={a.url} onPress={() => void Linking.openURL(a.url).catch(() => {})}>
            {a.contentType.startsWith('image/') ? (
              <Image source={{ uri: a.url }} style={{ width: 190, height: 190, borderRadius: 10, backgroundColor: colors.bg }} contentFit="cover" transition={250} />
            ) : (
              <Text style={{ color: colors.primary, textDecorationLine: 'underline' }}>{a.fileName}</Text>
            )}
          </Pressable>
        ))}
      </Bubble>
      <Text style={{ alignSelf: mine ? 'flex-end' : 'flex-start', fontSize: 11, color: colors.muted }}>{formatDateTime(message.createdAt)}</Text>
    </Appear>
  );
}

function Sending({ out, onRetry }: { out: Outgoing; onRetry: () => void }) {
  return (
    <View style={{ gap: 3, opacity: out.error ? 1 : 0.6 }}>
      <Bubble mine>
        {out.image ? <Image source={{ uri: out.image.uri }} style={{ width: 190, height: 190, borderRadius: 10 }} contentFit="cover" /> : null}
        {out.text ? <Text style={{ color: colors.text, lineHeight: 21 }}>{out.text}</Text> : null}
      </Bubble>
      {out.error ? (
        <Pressable onPress={onRetry} hitSlop={8} style={{ alignSelf: 'flex-end' }}>
          <Text style={{ fontSize: 12, color: colors.danger }}>{out.error} แตะเพื่อส่งอีกครั้ง</Text>
        </Pressable>
      ) : (
        <Text style={{ alignSelf: 'flex-end', fontSize: 11, color: colors.muted }}>กำลังส่ง...</Text>
      )}
    </View>
  );
}
