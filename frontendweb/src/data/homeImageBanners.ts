export interface HomeImageBanner {
  id: string;
  /** Finished banner artwork, shown as-is (no text drawn over it). ~3.57:1, e.g. 1269 × 356 for sharp 2× display. */
  imageUrl: string;
  /** Describes what the artwork says, for screen readers. */
  alt: string;
  /** Gradient + glow shown in the frame until the artwork file exists. */
  fallback: { gradient: string; glow: string };
  /** In-app route the banner opens. Leave out while there's nowhere to send people. */
  to?: string;
}

/**
 * The two image banners side by side between คอมเซ็ตแนะนำ and สินค้ามาใหม่ (see HomeImageBannersSection).
 * Drop the artwork into frontendweb/public/images/home/ under these names.
 * TODO(backend): no banner type for this slot yet — move to an admin-managed banner type when one exists.
 */
export const homeImageBanners: readonly HomeImageBanner[] = [
  {
    id: 'by-order',
    imageUrl: '/images/home/by-order.jpg',
    alt: 'BY ORDER สั่งซื้อสินค้า: กดสั่งซื้อ ชำระเงิน รับอีเมล รอรับของ 3-5 วันทำการ',
    fallback: {
      gradient: 'from-[#18181B] via-[#27272A] to-[#450A0A]',
      glow: 'bg-[radial-gradient(circle_at_82%_50%,rgba(220,38,38,0.32),transparent_55%)]',
    },
  },
  {
    id: 'order-channels',
    imageUrl: '/images/home/order-channels.jpg',
    alt: 'สั่งซื้อเพิ่มเติมได้ที่ Shopee, Lazada และ TikTok Shop',
    fallback: {
      gradient: 'from-[#7F1D1D] via-[#DC2626] to-[#F97316]',
      glow: 'bg-[radial-gradient(circle_at_18%_40%,rgba(255,255,255,0.22),transparent_50%)]',
    },
  },
];
