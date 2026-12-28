import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Pressable } from './motion';
import { Icon } from './Icon';
import type { Article } from '../lib/types';
import { colors, styles } from './ui';
import { Text } from './text';

export function ArticleCard({ article, width }: { article: Article; width?: number }) {
  return (
    <Pressable
      onPress={() => router.push(`/articles/${article.slug}`)}
      style={({ pressed }) => [styles.card, { width, padding: 0, overflow: 'hidden', opacity: pressed ? 0.9 : 1 }]}
    >
      {article.imageUrl ? (
        <Image source={{ uri: article.imageUrl }} style={{ width: '100%', aspectRatio: 16 / 9 }} contentFit="cover" transition={250} />
      ) : (
        <LinearGradient colors={['#fef2f2', '#f1f5f9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: '100%', aspectRatio: 2.4, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="file-text" size={34} color={colors.primary} style={{ opacity: 0.4 }} />
        </LinearGradient>
      )}
      <View style={{ padding: 14, gap: 4 }}>
        {article.category ? <Text style={{ fontSize: 11, fontWeight: '600', color: colors.primary }}>{article.category}</Text> : null}
        <Text numberOfLines={2} style={{ fontSize: 15, fontWeight: '700', lineHeight: 22, color: colors.text, minHeight: 44 }}>
          {article.title}
        </Text>
        <Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 19, color: colors.muted }}>
          {article.excerpt}
        </Text>
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>{article.date}</Text>
      </View>
    </Pressable>
  );
}
