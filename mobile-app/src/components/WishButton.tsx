import { useWishlist } from '../state/wishlist';
import { Icon } from './Icon';
import { Pressable } from './motion';
import { colors } from './ui';

/** The heart on a product: saves it to the customer's wishlist, or takes it off. */
export function WishButton({ category, productId, size = 30 }: { category: string; productId: string; size?: number }) {
  const { has, toggle } = useWishlist();
  const saved = has(productId);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={saved ? 'เอาออกจากรายการโปรด' : 'เพิ่มในรายการโปรด'}
      hitSlop={6}
      onPress={() => toggle(category, productId)}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: saved ? colors.primarySoft : 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: saved ? colors.primary : colors.border }}
    >
      <Icon name={saved ? 'heartFill' : 'heart'} size={size * 0.5} color={saved ? colors.primary : colors.muted} />
    </Pressable>
  );
}
