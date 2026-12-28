import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { Appear } from '../../components/motion';
import { HtmlContent } from '../../components/HtmlContent';
import { colors, ErrorState, Loading, styles, useLoad } from '../../components/ui';
import { api } from '../../lib/api';
import { Text } from '../../components/text';

/** Articles already counted since the app was opened, so reopening one doesn't add a view. */
const counted = new Set<string>();

export default function ArticleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: article, error, loading, reload } = useLoad(() => api.article(slug), [slug]);

  useEffect(() => {
    if (!article || counted.has(article.slug)) return;
    counted.add(article.slug);
    api.articleViewed(article.slug).catch(() => {});
  }, [article]);

  if (loading && !article) return <Loading kind="article" />;
  if (!article) return <ErrorState message={error ?? 'ไม่พบบทความ'} onRetry={reload} />;
  return (
    <Appear style={{ flex: 1 }}>
    <ScrollView style={{ flex: 1, backgroundColor: '#fff' }} contentContainerStyle={{ paddingBottom: 40 }}>
      {article.imageUrl ? <Image source={{ uri: article.imageUrl }} style={{ width: '100%', aspectRatio: 16 / 9 }} contentFit="cover" transition={250} /> : null}
      <View style={{ padding: 16, gap: 8 }}>
        <Text style={{ fontSize: 22, lineHeight: 31, fontWeight: '800', color: colors.text }}>{article.title}</Text>
        <Text style={[styles.muted, { marginBottom: 8 }]}>
          {article.date} · อ่าน {article.views.toLocaleString('th-TH')} ครั้ง
        </Text>
        <HtmlContent html={article.content} />
      </View>
    </ScrollView>
    </Appear>
  );
}
