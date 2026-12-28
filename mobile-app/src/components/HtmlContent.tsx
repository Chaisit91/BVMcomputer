import { Image } from 'expo-image';
import { useMemo, type ReactNode } from 'react';
import { Linking, ScrollView, View, type TextStyle } from 'react-native';
import { find, parseHtml, type HtmlElement, type HtmlNode } from '../lib/html';
import { bannerAction } from '../lib/links';
import { colors } from './ui';
import { Text } from './text';

const BODY: TextStyle = { fontSize: 15, lineHeight: 25, color: '#475569' };
const BLOCKS = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'table', 'img', 'blockquote', 'section', 'figure', 'hr']);
const isBlock = (n: HtmlNode): n is HtmlElement => typeof n !== 'string' && BLOCKS.has(n.tag);

/** Article body as native views, styled like the storefront's article page. */
export function HtmlContent({ html }: { html: string }) {
  const nodes = useMemo(() => parseHtml(html), [html]);
  return <View style={{ gap: 14 }}>{blocks(nodes, BODY)}</View>;
}

function openLink(href: string) {
  const inApp = bannerAction(href);
  if (inApp) inApp();
  else if (/^(mailto|tel):/i.test(href)) void Linking.openURL(href).catch(() => {});
}

function inline(nodes: HtmlNode[]): ReactNode[] {
  return nodes.map((n, i) => {
    if (typeof n === 'string') return n;
    if (n.tag === 'br') return '\n';
    if (n.tag === 'strong' || n.tag === 'b') return <Text key={i} style={{ fontWeight: '700', color: colors.text }}>{inline(n.children)}</Text>;
    if (n.tag === 'em' || n.tag === 'i') return <Text key={i} style={{ fontStyle: 'italic' }}>{inline(n.children)}</Text>;
    if (n.tag === 'a') return <Text key={i} style={{ color: colors.primary, fontWeight: '600' }} onPress={() => openLink(n.attrs.href ?? '')}>{inline(n.children)}</Text>;
    return <Text key={i}>{inline(n.children)}</Text>;
  });
}

/** Runs of text become one paragraph; block elements are drawn one under another. */
function blocks(nodes: HtmlNode[], style: TextStyle): ReactNode[] {
  const out: ReactNode[] = [];
  let run: HtmlNode[] = [];
  const flush = () => {
    if (run.some((n) => typeof n !== 'string' || n.trim())) out.push(<Text key={out.length} style={style}>{inline(run)}</Text>);
    run = [];
  };
  for (const n of nodes) {
    if (!isBlock(n)) {
      run.push(n);
      continue;
    }
    flush();
    out.push(<Block key={out.length} el={n} style={style} />);
  }
  flush();
  return out;
}

function Block({ el, style }: { el: HtmlElement; style: TextStyle }) {
  switch (el.tag) {
    case 'h1':
    case 'h2':
      return (
        <View style={{ borderLeftWidth: 4, borderColor: colors.primary, paddingLeft: 10, marginTop: 10 }}>
          <Text style={{ fontSize: 18, lineHeight: 26, fontWeight: '700', color: colors.text }}>{inline(el.children)}</Text>
        </View>
      );
    case 'h3':
    case 'h4':
      return <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '700', color: colors.text, marginTop: 4 }}>{inline(el.children)}</Text>;
    case 'ul':
    case 'ol':
      return (
        <View style={{ gap: 6 }}>
          {el.children.filter((n): n is HtmlElement => typeof n !== 'string' && n.tag === 'li').map((li, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <Text style={[style, { color: colors.primary, fontWeight: '700', minWidth: 14 }]}>{el.tag === 'ol' ? `${i + 1}.` : '•'}</Text>
              <View style={{ flex: 1, gap: 6 }}>{blocks(li.children, style)}</View>
            </View>
          ))}
        </View>
      );
    case 'img':
      return el.attrs.src ? <Image source={{ uri: el.attrs.src }} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 12 }} contentFit="contain" transition={250} /> : null;
    case 'hr':
      return <View style={{ height: 1, backgroundColor: colors.border }} />;
    case 'table':
      return <Table el={el} />;
    default: {
      const kind = /\b(tip|warn)\b/.exec(el.attrs.class ?? '')?.[1];
      if (!kind) return <View style={{ gap: 14 }}>{blocks(el.children, style)}</View>;
      const tone = kind === 'tip' ? { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46' } : { bg: '#fffbeb', border: '#fde68a', text: '#92400e' };
      return (
        <View style={{ backgroundColor: tone.bg, borderColor: tone.border, borderWidth: 1, borderRadius: 12, padding: 14, gap: 6 }}>
          {blocks(el.children, { ...style, color: tone.text })}
        </View>
      );
    }
  }
}

/** Fixed-width columns in a sideways scroller, so cells line up and long tables stay readable. */
function Table({ el }: { el: HtmlElement }) {
  const rows = find(el.children, 'tr').map((tr) => tr.children.filter((n): n is HtmlElement => typeof n !== 'string' && (n.tag === 'td' || n.tag === 'th')));
  const columns = Math.max(0, ...rows.map((r) => r.length));
  const width = columns <= 2 ? 170 : 140;
  return (
    <ScrollView horizontal style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: '#fff' }}>
      <View>
        {rows.map((cells, r) => (
          <View key={r} style={{ flexDirection: 'row', borderTopWidth: r ? 1 : 0, borderColor: '#f1f5f9', backgroundColor: cells[0]?.tag === 'th' && r === 0 ? colors.bg : '#fff' }}>
            {cells.map((cell, c) => (
              <View key={c} style={{ width, paddingHorizontal: 12, paddingVertical: 10 }}>
                {blocks(cell.children, { fontSize: 13, lineHeight: 20, color: cell.tag === 'th' ? colors.text : '#475569', fontWeight: cell.tag === 'th' ? '700' : '400' })}
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
