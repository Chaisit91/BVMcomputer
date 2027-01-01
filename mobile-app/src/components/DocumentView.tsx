import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { bannerAction } from '../lib/links';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { Text } from './text';
import { Button, Card, colors, styles } from './ui';

/** Same shape as the storefront's info pages (frontendweb/src/components/layout/DocumentPage.tsx). */
export type DocumentAction = { label: string; to: string } | { label: string; chat: true };
export interface InfoDocument {
  updatedAt?: string;
  intro: string[];
  sections: {
    id: string;
    title: string;
    paragraphs?: string[];
    steps?: string[];
    items?: string[];
    faq?: { question: string; answer: string }[];
    tip?: string;
    actions?: DocumentAction[];
  }[];
}

const body = { color: '#475569', lineHeight: 23 } as const;

export function DocumentView({ document, draftNote }: { document: InfoDocument; draftNote: string }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View style={{ backgroundColor: colors.warningSoft, borderRadius: 12, padding: 12 }}>
        <Text style={{ fontSize: 13, lineHeight: 20, color: '#92400e' }}>{draftNote}</Text>
      </View>
      {document.updatedAt ? (
        <Text style={{ fontSize: 12, color: colors.muted }}>ปรับปรุงล่าสุด {new Date(document.updatedAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
      ) : null}
      {document.intro.map((p) => (
        <Text key={p} style={body}>{p}</Text>
      ))}
      {document.sections.map((s, n) => (
        <Card key={s.id} style={{ gap: 10 }}>
          <Text style={[styles.h2, { fontSize: 17, lineHeight: 26 }]}>{n + 1}. {s.title}</Text>
          {s.paragraphs?.map((p) => <Text key={p} style={body}>{p}</Text>)}
          {s.steps?.map((t, i) => <Point key={t} mark={`${i + 1}.`} text={t} />)}
          {s.items?.map((t) => <Point key={t} mark="•" text={t} />)}
          {s.faq?.map((f) => <Question key={f.question} {...f} />)}
          {s.tip ? <Text style={{ backgroundColor: '#ecfdf5', color: '#065f46', borderRadius: 10, padding: 10, fontSize: 13, lineHeight: 20 }}>เคล็ดลับ: {s.tip}</Text> : null}
          {s.actions?.map((a) => {
            const go = 'chat' in a ? () => router.push('/chat') : bannerAction(a.to);
            return go ? <Button key={a.label} title={a.label} variant="outline" style={{ height: 42 }} onPress={go} /> : null;
          })}
        </Card>
      ))}
    </ScrollView>
  );
}

const Point = ({ mark, text }: { mark: string; text: string }) => (
  <View style={{ flexDirection: 'row', gap: 8 }}>
    <Text style={{ color: colors.primary, fontWeight: '700', lineHeight: 23, minWidth: 14 }}>{mark}</Text>
    <Text style={[body, { flex: 1 }]}>{text}</Text>
  </View>
);

function Question({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => setOpen((v) => !v)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, gap: 8 }}>
      <View style={[styles.row, { gap: 10 }]}>
        <Text style={{ flex: 1, fontWeight: '600', color: colors.text, lineHeight: 22 }}>{question}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </View>
      {open ? <Text style={body}>{answer}</Text> : null}
    </Pressable>
  );
}
