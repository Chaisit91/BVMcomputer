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
      {/* Optical offset: weight sits in the round base (mass centre 15.2), drawn 6.5% wider than tall-scale so it carries a little more weight; lifted so its visual centre meets the middle of the Thai line incl. tone marks. Tip may pass the viewBox top (the svg is overflow-visible, still inside its 24px slot). Optically sized against the category grid (18.3px solid square): narrow shapes are drawn taller so they read as the same size. */}
      <g transform="translate(0 -2.7) translate(12 12.25) scale(1.092 1.025) translate(-12 -12.25)">
        <path
          fill="currentColor"
          d="M12.6 1.2c.6 3-1 5-2.7 6.9C7.9 10.3 5 12.6 5 16.3a7 7 0 0 0 14 0c0-2.8-1.3-5-2.6-6.6-.3 1.6-1.2 2.8-2.6 3.4.6-4.6-.4-8.9-1.2-11.9Z"
        />
        <path fill="#fff" d="M12 13.9c-1.3 1.3-2.4 2.4-2.4 4.1a2.4 2.4 0 0 0 4.8 0c0-1.6-1-2.8-2.4-4.1Z" />
      </g>
    </svg>
  );
}

/** คอมเซ็ตแนะนำ: solid tower case, white side-glass window and three front fan lights. */
export function TowerCaseSolidIcon({ className }: SectionIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      {/* Optical offset: fan lights weigh down the lower half (mass centre 13.0), body 14.2 wide (was 13) for a touch more weight; lifted to the middle of the Thai line incl. tone marks. Optically sized against the category grid (18.3px solid square): narrow shapes are drawn taller so they read as the same size. */}
      <g transform="translate(0 -1.4) translate(12 12) scale(1.041) translate(-12 -12)">
        <rect x="4.9" y="1.5" width="14.2" height="21" rx="2.2" fill="currentColor" />
        <rect x="7.7" y="4" width="8.6" height="7.5" rx="1" fill="#fff" />
        <circle cx="12" cy="14.3" r="1.05" fill="#fff" />
        <circle cx="12" cy="17" r="1.05" fill="#fff" />
        <circle cx="12" cy="19.7" r="1.05" fill="#fff" />
      </g>
    </svg>
  );
}

/** สินค้ามาใหม่: solid 3D parcel with white lid seam and fold lines. */
export function PackageSolidIcon({ className }: SectionIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      {/* Optical offset: near-centred box (mass centre 12.4); lifted to the middle of the Thai line incl. tone marks. Optically sized against the category grid (18.3px solid square): narrow shapes are drawn taller so they read as the same size. */}
      <g transform="translate(0 -1.1) translate(12 12) scale(1.015) translate(-12 -12)">
        <path fill="currentColor" d="M12 1.6 21.2 6.2v11.6L12 22.4 2.8 17.8V6.2Z" strokeLinejoin="round" />
        <g fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.4 6.6 12 10.9l8.6-4.3" />
          <path d="M12 10.9v10.6" />
          <path d="m7.6 4.3 8.7 4.4v3.6" />
        </g>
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
          <stop offset="0%" stopColor="rgb(var(--brand))" />
          <stop offset="100%" stopColor="rgb(var(--brand))" />
        </linearGradient>
      </defs>
      {/* Optical offset: centred on the cap height of "Special deals" (Latin caps sit higher than Thai letters). Optically sized against the category grid (18.3px solid square): narrow shapes are drawn taller so they read as the same size. */}
      <g transform="translate(0 -1.6) translate(12 12) scale(1.066) translate(-12 -12)">
        <path fill={`url(#${gradientId})`} d="M14 1.5 4.2 13.6h6.6l-1.3 8.9 10.3-12.6h-6.7L14 1.5Z" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** บริการจัดสเปคและอัปเกรด: solid open-end wrench crossed in an X with a 2.2px-line screwdriver. */
export function WrenchScrewdriverIcon({ className }: SectionIconProps) {
  // The screwdriver cuts a thin gap out of the wrench where they cross, so the two tools read as separate pieces.
  const maskId = `wrench-gap-${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="#fff" />
          <path d="M12 2.6v10.6" transform="rotate(-45 12 12)" stroke="#000" strokeWidth="4.4" strokeLinecap="round" />
        </mask>
      </defs>
      {/* Optical offset: symmetric shape (centre 12.0); lifted to the middle of the Thai line incl. tone marks. Optically sized against the category grid (18.3px solid square): narrow shapes are drawn taller so they read as the same size. The screwdriver line is 1.79 so it still draws 2.2 units thick after scaling. */}
      <g transform="translate(0 -0.9) translate(12 12) scale(1.229) translate(-12 -12)">
        {/* Wrench, drawn upright then turned 45°: jaw top-right, handle bottom-left. */}
        <g mask={`url(#${maskId})`}>
          <path
            fill="currentColor"
            transform="rotate(45 12 12)"
            d="M10.5 2v3.2q0 .8.7.8h1.6q.7 0 .7-.8V2q3 1 3 4 0 2.6-3.1 3.6v11q0 1.4-1.4 1.4t-1.4-1.4v-11Q7.5 8.6 7.5 6q0-3 3-4Z"
          />
        </g>
        {/* Screwdriver, 2.2px lines, upright then turned -45°: tip top-left, handle bottom-right. */}
        <g transform="rotate(-45 12 12)" fill="none" stroke="currentColor" strokeWidth="1.79" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2.6v10.6" />
          <rect x="9.9" y="14.2" width="4.2" height="7.2" rx="1.6" />
        </g>
      </g>
    </svg>
  );
}

/** บทความและรีวิว: solid document with a white folded corner and three white text lines. */
export function ArticleSolidIcon({ className }: SectionIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      {/* Optical offset: symmetric page (centre 12.0); lifted to the middle of the Thai line incl. tone marks. Optically sized against the category grid (18.3px solid square): a narrow page is drawn a little taller. */}
      <g transform="translate(0 -0.9) translate(12 12) scale(1.04) translate(-12 -12)">
        <path fill="currentColor" d="M6.6 2h8.1L19.4 6.7v13.7a1.6 1.6 0 0 1-1.6 1.6H6.6A1.6 1.6 0 0 1 5 20.4V3.6A1.6 1.6 0 0 1 6.6 2Z" />
        <path fill="#fff" d="M14.3 2.9v3.3c0 .6.5 1.1 1.1 1.1h3.1Z" />
        <rect x="8" y="10.2" width="8" height="1.5" rx=".75" fill="#fff" />
        <rect x="8" y="13.6" width="8" height="1.5" rx=".75" fill="#fff" />
        <rect x="8" y="17" width="5.2" height="1.5" rx=".75" fill="#fff" />
      </g>
    </svg>
  );
}

/** สินค้าขายดี: solid trophy (cup, side handles, stem and base) with a white star cut into the cup. */
export function TrophySolidIcon({ className }: SectionIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      {/* Optical offset: the heavy cup sits in the upper half (mass centre above 12), so no lift is needed to meet the middle of the Thai line incl. tone marks. Optically sized against the category grid (18.3px solid square). */}
      <g transform="translate(12 12) scale(1.05) translate(-12 -12)">
        <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" d="M6.4 4.6H3.5v1.6a4.2 4.2 0 0 0 3.6 4.1M17.6 4.6h2.9v1.6a4.2 4.2 0 0 1-3.6 4.1" />
        <path fill="currentColor" d="M6 2.5h12v6.6a6 6 0 0 1-12 0Z" />
        <rect x="10.8" y="14.4" width="2.4" height="3.8" fill="currentColor" />
        <rect x="7" y="18" width="10" height="3.5" rx="1" fill="currentColor" />
        <path fill="#fff" d="M12 5.7l.68 1.77 1.89.1-1.48 1.19.5 1.82L12 9.55l-1.59 1.03.5-1.82-1.48-1.19 1.89-.1Z" />
      </g>
    </svg>
  );
}
