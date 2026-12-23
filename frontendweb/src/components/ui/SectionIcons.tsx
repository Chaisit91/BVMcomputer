import { useId } from 'react';

/**
 * Solid "cut" icons for homepage section headings: a solid shape in currentColor
 * with small white details on top. 24×24 grid; size them with className.
 */
interface SectionIconProps {
  className?: string;
}

/** สินค้ายอดนิยม: solid flame with a white inner flame. */
export function FlameSolidIcon({ className }: SectionIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M12.6 1.2c.6 3-1 5-2.7 6.9C7.9 10.3 5 12.6 5 16.3a7 7 0 0 0 14 0c0-2.8-1.3-5-2.6-6.6-.3 1.6-1.2 2.8-2.6 3.4.6-4.6-.4-8.9-1.2-11.9Z"
      />
      <path fill="#fff" d="M12 13.9c-1.3 1.3-2.4 2.4-2.4 4.1a2.4 2.4 0 0 0 4.8 0c0-1.6-1-2.8-2.4-4.1Z" />
    </svg>
  );
}

/** คอมเซ็ตแนะนำ: solid tower case, white side-glass window and three front fan lights. */
export function TowerCaseSolidIcon({ className }: SectionIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <rect x="5.5" y="1.5" width="13" height="21" rx="2.2" fill="currentColor" />
      <rect x="8" y="4" width="8" height="7.5" rx="1" fill="#fff" />
      <circle cx="12" cy="14.3" r="1.05" fill="#fff" />
      <circle cx="12" cy="17" r="1.05" fill="#fff" />
      <circle cx="12" cy="19.7" r="1.05" fill="#fff" />
    </svg>
  );
}

/** สินค้ามาใหม่: solid 3D parcel with white lid seam and fold lines. */
export function PackageSolidIcon({ className }: SectionIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M12 1.6 21.2 6.2v11.6L12 22.4 2.8 17.8V6.2Z" strokeLinejoin="round" />
      <g fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.4 6.6 12 10.9l8.6-4.3" />
        <path d="M12 10.9v10.6" />
        <path d="m7.6 4.3 8.7 4.4v3.6" />
      </g>
    </svg>
  );
}

/** Special deals: lightning bolt filled with a red -> orange gradient. */
export function BoltGradientIcon({ className }: SectionIconProps) {
  // Unique per instance so two bolts on a page never share (or lose) a gradient.
  const gradientId = `bolt-gradient-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>
      <path fill={`url(#${gradientId})`} d="M14 1.5 4.2 13.6h6.6l-1.3 8.9 10.3-12.6h-6.7L14 1.5Z" strokeLinejoin="round" />
    </svg>
  );
}
