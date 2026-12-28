import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type TextInputProps, type ViewStyle } from 'react-native';
import { Dots, Pressable, Skeleton, type SkeletonKind } from './motion';
import { Text, TextInput } from './text';

/** Same palette as the storefront (frontendweb/tailwind.config.js): brand red + ink navy. */
export const colors = {
  primary: '#e2001a',
  primaryLight: '#ff2d3f',
  primaryDark: '#b3000f',
  primarySoft: '#fef2f2',
  ink: '#0b1220',
  inkLight: '#141d33',
  text: '#172033',
  muted: '#64748b',
  border: '#e2e8f0',
  bg: '#f8fafc',
  card: '#ffffff',
  danger: '#dc2626',
  success: '#16a34a',
  warning: '#d97706',
  warningSoft: '#fffbeb',
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'outline' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && { backgroundColor: colors.primary },
        variant === 'danger' && { backgroundColor: colors.danger },
        variant === 'outline' && { borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.card },
        off && { opacity: 0.5 },
        pressed && !off && { opacity: 0.8 },
        style,
      ]}
    >
      {loading ? (
        <Dots color={variant === 'outline' ? colors.primary : '#fff'} size={7} />
      ) : (
        <Text style={[styles.buttonText, variant === 'outline' && { color: colors.primary }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        {...props}
        style={[styles.input, error ? { borderColor: colors.danger } : null, props.multiline && { minHeight: 72 }, props.style]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** `kind` draws the shape of what is coming; without it, three dots. */
export function Loading({ label, kind, columns }: { label?: string; kind?: SkeletonKind; columns?: number }) {
  if (kind) return <Skeleton kind={kind} columns={columns} style={{ flex: 1, paddingTop: 16 }} />;
  return (
    <View style={styles.center}>
      <Dots color={colors.primary} size={11} />
      {label ? <Text style={[styles.muted, { marginTop: 8 }]}>{label}</Text> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={[styles.muted, { textAlign: 'center', marginBottom: 12 }]}>{message}</Text>
      {onRetry ? <Button title="ลองใหม่" variant="outline" onPress={onRetry} /> : null}
    </View>
  );
}

export function Empty({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <View style={styles.center}>
      <Text style={[styles.muted, { textAlign: 'center', marginBottom: 12 }]}>{message}</Text>
      {children}
    </View>
  );
}

/** Loads data once (and again on reload()); keeps the last good data while reloading. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    load()
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'เกิดข้อผิดพลาด'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return { data, error, loading, reload: () => setTick((t) => t + 1) };
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  button: { height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  label: { fontSize: 14, color: colors.text, marginBottom: 6, fontWeight: '500' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.card,
  },
  error: { color: colors.danger, fontSize: 13, marginTop: 4 },
  // The storefront's "shadow-card": white, rounded, a soft navy shadow instead of a hard border.
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  muted: { color: colors.muted, fontSize: 14 },
  h1: { fontSize: 22, fontWeight: '700', color: colors.text },
  h2: { fontSize: 18, fontWeight: '700', color: colors.text },
  price: { fontSize: 16, fontWeight: '700', color: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center' },
});
