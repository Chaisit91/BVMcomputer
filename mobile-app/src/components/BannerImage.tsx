import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { Pressable } from './motion';
import { bannerAction } from '../lib/links';
import type { Banner } from '../lib/types';
import { Text } from './text';

/** One admin banner: its picture, or a dark red gradient with the title until a picture is uploaded. */
export function BannerImage({ banner, style, children }: { banner: Banner; style: ViewStyle; children?: ReactNode }) {
  const onPress = bannerAction(banner.href);
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'link' : 'image'}
      accessibilityLabel={banner.title}
      style={({ pressed }) => [{ overflow: 'hidden', backgroundColor: '#e6ebf2', opacity: pressed ? 0.9 : 1 }, style]}
    >
      {banner.imageUrl ? (
        <Image source={{ uri: banner.imageUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={250} />
      ) : (
        <LinearGradient colors={['#18181B', '#7F1D1D', '#DC2626']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
          {children ? null : <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>{banner.title}</Text>}
        </LinearGradient>
      )}
      {children ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>{children}</View> : null}
    </Pressable>
  );
}
