import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable as RNPressable, View, type DimensionValue, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

// Everything here moves only transform and opacity, on the UI thread, so it stays smooth while data loads.
const useNativeDriver = Platform.OS !== 'web';

/** The phone's "reduce motion" setting turns movement off. */
let still = false;
AccessibilityInfo.isReduceMotionEnabled().then((on) => (still = on), () => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => (still = on));

const AnimatedPressable = Animated.createAnimatedComponent(RNPressable);

/** Use instead of react-native's: whatever is pressed sinks under the finger and springs back. */
export function Pressable({ style, onPressIn, onPressOut, onLayout, ...props }: PressableProps) {
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);
  const width = useRef(200);
  const spring = (toValue: number) => {
    if (!still && props.onPress) Animated.spring(scale, { toValue, speed: 40, bounciness: toValue === 1 ? 10 : 0, useNativeDriver }).start();
  };
  return (
    <AnimatedPressable
      {...props}
      onLayout={(e) => {
        width.current = e.nativeEvent.layout.width;
        onLayout?.(e);
      }}
      onPressIn={(e) => {
        setPressed(true);
        // The same shrink is invisible on an icon and too much on a full-width card.
        spring(width.current < 70 ? 0.84 : width.current < 220 ? 0.94 : 0.97);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        spring(1);
        onPressOut?.(e);
      }}
      style={[typeof style === 'function' ? style({ pressed }) : style, { transform: [{ scale }] }]}
    />
  );
}

/** Fades its content in with a short slide, once, when it first shows. `from` is where it slides from. */
export function Appear({ children, style, from = 'bottom', delay = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: 'bottom' | 'right'; delay?: number }) {
  const [progress] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    const run = Animated.timing(progress, { toValue: 1, duration: 280, delay, easing: Easing.out(Easing.cubic), useNativeDriver });
    run.start();
    return () => run.stop();
  }, [progress, delay]);
  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [from === 'right' ? 60 : 14, 0] });
  return <Animated.View style={[style, { opacity: progress, transform: [from === 'right' ? { translateX: offset } : { translateY: offset }] }]}>{children}</Animated.View>;
}

/** Bounces its content each time `on` changes to a new truthy value: a tab being opened, the cart count going up. */
export function Pop({ on, children, style }: { on: unknown; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [scale] = useState(() => new Animated.Value(1));
  const last = useRef(on);
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (!on || still) return;
    scale.setValue(0.6);
    Animated.spring(scale, { toValue: 1, speed: 14, bounciness: 16, useNativeDriver }).start();
  }, [on, scale]);
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** Runs 0 → 1 over and over while mounted. */
function useLoop(duration: number) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver }));
    loop.start();
    return () => loop.stop();
  }, [value, duration]);
  return value;
}

/** Three dots rising one after another: waiting for an answer or for a button's work. */
export function Dots({ color, size = 8 }: { color: string; size?: number }) {
  const t = useLoop(1000);
  return (
    <View accessibilityLabel="กำลังโหลด" style={{ flexDirection: 'row', gap: size * 0.7, height: size * 2, alignItems: 'flex-end' }}>
      {[0.1, 0.25, 0.4].map((start) => {
        const range = [0, start, start + 0.18, start + 0.36, 1];
        return (
          <Animated.View
            key={start}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: color,
              opacity: t.interpolate({ inputRange: range, outputRange: [0.45, 0.45, 1, 0.45, 0.45] }),
              transform: [{ translateY: t.interpolate({ inputRange: range, outputRange: [0, 0, -size, 0, 0] }) }],
            }}
          />
        );
      })}
    </View>
  );
}

const Box = ({ w = '100%', h, r = 6, style }: { w?: DimensionValue; h?: number; r?: number; style?: ViewStyle }) => <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: '#e6ebf2' }, style]} />;
const panel: ViewStyle = { backgroundColor: '#fff', borderRadius: 16, padding: 12, gap: 10 };

const TileShape = ({ width }: { width: DimensionValue }) => (
  <View style={[panel, { width }]}>
    <Box style={{ aspectRatio: 1 }} r={10} />
    <Box h={12} />
    <Box h={12} w="65%" />
    <Box h={16} w="45%" style={{ marginTop: 6 }} />
  </View>
);

/**
 * What is about to appear, in grey: product cards (`grid`, or `strip` for one sideways row), rows with a picture (`rows`),
 * a product page (`detail`), or an article (`article`). `tiles` is the home screen's category grid, `banner` its top picture.
 */
export type SkeletonKind = 'grid' | 'strip' | 'rows' | 'detail' | 'article' | 'tiles' | 'banner';

function Shape({ kind, columns, count }: { kind: SkeletonKind; columns: number; count?: number }) {
  const times = (n: number) => Array.from({ length: count ?? n }, (_, i) => i);
  switch (kind) {
    case 'grid':
    case 'strip': {
      const perRow = kind === 'strip' ? 2 : columns;
      return times(kind === 'strip' ? 1 : 4).map((row) => (
        <View key={row} style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16 }}>
          {Array.from({ length: perRow }, (_, i) => (
            <View key={i} style={{ flex: 1 }}>
              <TileShape width="100%" />
            </View>
          ))}
        </View>
      ));
    }
    case 'rows':
      return times(8).map((i) => (
        <View key={i} style={[panel, { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16 }]}>
          <Box w={52} h={52} r={10} />
          <View style={{ flex: 1, gap: 9 }}>
            <Box h={12} w={i % 2 ? '70%' : '88%'} />
            <Box h={12} w="40%" />
          </View>
        </View>
      ));
    case 'detail':
      return (
        <>
          <Box style={{ aspectRatio: 1.18, marginTop: -16 }} r={0} />
          <View style={{ paddingHorizontal: 16, gap: 12 }}>
            <Box h={20} />
            <Box h={20} w="60%" />
            <Box h={28} w="38%" />
            <View style={[panel, { gap: 16, marginTop: 8 }]}>{[80, 65, 90, 55, 75].map((w) => <Box key={w} h={12} w={`${w}%`} />)}</View>
          </View>
        </>
      );
    case 'article':
      return times(3).map((i) => (
        <View key={i} style={[panel, { padding: 0, paddingBottom: 14, marginHorizontal: 16, overflow: 'hidden' }]}>
          <Box style={{ aspectRatio: 16 / 9 }} r={0} />
          <View style={{ paddingHorizontal: 14, gap: 10 }}>
            <Box h={16} w="85%" />
            <Box h={12} />
            <Box h={12} w="55%" />
          </View>
        </View>
      ));
    case 'tiles':
      return [0, 1, 2].map((row) => (
        <View key={row} style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[panel, { flex: 1, alignItems: 'center' }]}>
              <Box w={32} h={32} r={8} />
              <Box h={11} w="70%" />
            </View>
          ))}
        </View>
      ));
    case 'banner':
      return <Box style={{ aspectRatio: 1.92, marginHorizontal: 16, width: 'auto' }} r={16} />;
  }
}

/** The grey shapes with one band of light sweeping over all of them. */
export function Skeleton({ kind, columns = 2, count, style }: { kind: SkeletonKind; columns?: number; count?: number; style?: StyleProp<ViewStyle> }) {
  const t = useLoop(1300);
  const [width, setWidth] = useState(0);
  return (
    <View accessibilityLabel="กำลังโหลด" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[{ overflow: 'hidden', gap: 12 }, style]}>
      <Shape kind={kind} columns={columns} count={count} />
      {width ? (
        <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: width * 0.6, pointerEvents: 'none', transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-width * 0.6, width] }) }] }}>
          <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
        </Animated.View>
      ) : null}
    </View>
  );
}
