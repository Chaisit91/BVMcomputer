import { View, type TextInputProps, type ViewStyle } from 'react-native';
import { Pressable } from './motion';
import { Icon } from './Icon';
import { Text, TextInput } from './text';
import { colors, styles } from './ui';

const box: ViewStyle = { height: 46, gap: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingLeft: 16, paddingRight: 6, backgroundColor: '#fff' };

/** The one search field of the app: icon, text, and a clear button once something is typed. */
export function SearchBar({ value, onChangeText, style, ...props }: Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> & { value: string; onChangeText: (text: string) => void; style?: ViewStyle }) {
  return (
    <View style={[styles.row, box, style]}>
      <Icon name="search" size={18} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={colors.muted}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        // No lineHeight or vertical padding: iOS would push Thai vowels out of the field.
        style={{ flex: 1, minWidth: 0, height: 44, paddingVertical: 0, fontSize: 16, color: colors.text }}
        {...props}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} accessibilityLabel="ล้างคำค้นหา" style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="xCircle" size={18} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Looks like the search field but opens the search screen. */
export function SearchButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="search" accessibilityLabel={label} style={({ pressed }) => [styles.row, box, { opacity: pressed ? 0.7 : 1 }]}>
      <Icon name="search" size={18} color={colors.muted} />
      <Text numberOfLines={1} style={{ flex: 1, fontSize: 15, color: colors.muted }}>
        {label}
      </Text>
    </Pressable>
  );
}
