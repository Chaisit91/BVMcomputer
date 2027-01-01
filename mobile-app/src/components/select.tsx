import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { buildFilterDefs, collectFilterOptions, emptyBrowseState, hasActiveBrowse, type BrowseState, type SpecProduct } from '../lib/buildFilters';
import type { AdvisorSlot } from '../lib/types';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { SearchBar } from './SearchBar';
import { Text } from './text';
import { colors, Empty, styles } from './ui';

/** A full-screen window with a title and a close button, clear of the notch and the home bar. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen}>
          <View style={[styles.row, { justifyContent: 'space-between', gap: 12, padding: 16 }]}>
            <Text style={[styles.h2, { flexShrink: 1 }]}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="ปิด">
              <Icon name="x" size={24} color={colors.text} />
            </Pressable>
          </View>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            {children}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

/** One choice out of a list; long lists can be searched. `clearLabel` adds a first row that picks nothing. */
function OptionSheet({ title, options, value, clearLabel, onPick, onClose }: { title: string; options: string[]; value: string; clearLabel?: string; onPick: (value: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = [...(clearLabel && !q ? [''] : []), ...options.filter((o) => o.toLowerCase().includes(q))];
  return (
    <Sheet title={title} onClose={onClose}>
      {options.length > 12 ? <SearchBar value={query} onChangeText={setQuery} placeholder="ค้นหา" style={{ marginHorizontal: 16, marginBottom: 8 }} /> : null}
      {/* Not a FlatList: inside another list (the category page) it would lose its scrolling and padding. */}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 4 }}>
        {list.length ? null : <Empty message="ไม่พบตัวเลือกนี้" />}
        {list.map((item) => (
          <Pressable
            key={item || '-'}
            accessibilityRole="button"
            onPress={() => {
              onPick(item);
              onClose();
            }}
            style={[styles.row, { justifyContent: 'space-between', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: '#e9eef5' }]}
          >
            <Text style={{ flex: 1, color: item === value ? colors.primary : colors.text, fontWeight: item === value ? '700' : '400' }}>{item || clearLabel}</Text>
            {item === value ? <Icon name="check" size={18} color={colors.primary} /> : null}
          </Pressable>
        ))}
      </ScrollView>
    </Sheet>
  );
}

/** Looks like a Field; tapping opens the choices. */
export function SelectField({ label, value, options, onChange, error, disabled, placeholder = 'เลือก' }: { label: string; value: string; options: string[]; onChange: (value: string) => void; error?: string; disabled?: boolean; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.input, styles.row, { justifyContent: 'space-between', minHeight: 46, opacity: disabled ? 0.5 : 1 }, error ? { borderColor: colors.danger } : null]}
      >
        <Text style={{ flex: 1, fontSize: 16, color: value ? colors.text : colors.muted }}>{value || placeholder}</Text>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {open ? <OptionSheet title={label} options={options} value={value} onPick={onChange} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

export function Chip({ label, active, onPress, arrow }: { label: string; active: boolean; onPress: () => void; arrow?: boolean }) {
  const color = active ? '#fff' : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.row, { gap: 4, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.card }]}
    >
      <Text style={{ color, fontSize: 13, fontWeight: active ? '600' : '400' }}>{label}</Text>
      {arrow ? <Icon name="chevron-down" size={14} color={color} /> : null}
    </Pressable>
  );
}

const FILTER_LABEL: Record<string, string> = { brand: 'แบรนด์', priceRange: 'ช่วงราคา' };

/** The storefront's spec filters for one kind of part, as a sideways row; each chip opens its choices. */
export function FilterChips({ slot, products, state, onChange, inset = 0 }: { slot: AdvisorSlot; products: SpecProduct[]; state: BrowseState; onChange: (state: BrowseState) => void; inset?: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const fields = buildFilterDefs[slot].map((def) => ({ key: def.key, label: FILTER_LABEL[def.key] ?? def.label, options: collectFilterOptions(def, products) })).filter((f) => f.options.length > 1);
  const field = fields.find((f) => f.key === open);
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: inset }}>
        {hasActiveBrowse(state) ? <Chip label="ล้างตัวกรอง" active={false} onPress={() => onChange({ ...emptyBrowseState, sort: state.sort })} /> : null}
        {fields.map((f) => (
          <Chip key={f.key} arrow label={state.filters[f.key] || f.label} active={!!state.filters[f.key]} onPress={() => setOpen(f.key)} />
        ))}
      </ScrollView>
      {field ? (
        <OptionSheet
          title={field.label}
          options={field.options}
          value={state.filters[field.key] ?? ''}
          clearLabel="ทั้งหมด"
          onPick={(v) => onChange({ ...state, filters: { ...state.filters, [field.key]: v } })}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}
