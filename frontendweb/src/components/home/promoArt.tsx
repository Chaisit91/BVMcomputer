import type { ReactNode } from 'react';

/**
 * Line-art drawings for promo banners and cards (64×64 grid, one stroke weight, currentColor), shared
 * by the promo cards under the hero and the mini promo sliders, so every promo uses the same style.
 */
export type PromoArtComponent = (props: { className?: string }) => ReactNode;

function Art({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const ChipArt: PromoArtComponent = ({ className }) => (
  <Art className={className}>
    <rect x="15" y="15" width="34" height="34" rx="6" />
    <rect x="25" y="25" width="14" height="14" rx="2" />
    <path d="M25 7v8M32 7v8M39 7v8M25 49v8M32 49v8M39 49v8M7 25h8M7 32h8M7 39h8M49 25h8M49 32h8M49 39h8" />
  </Art>
);

export const GpuArt: PromoArtComponent = ({ className }) => (
  <Art className={className}>
    <rect x="5" y="16" width="54" height="32" rx="7" />
    <circle cx="22" cy="32" r="8" />
    <circle cx="42" cy="32" r="8" />
  </Art>
);

export const TruckArt: PromoArtComponent = ({ className }) => (
  <Art className={className}>
    <path d="M37 42V18a3 3 0 0 0-3-3H8a3 3 0 0 0-3 3v21a3 3 0 0 0 3 3h3M21 42h16M37 24h10l9 10v5a3 3 0 0 1-3 3h-2M37 42h4" />
    <circle cx="16" cy="44" r="5" />
    <circle cx="46" cy="44" r="5" />
  </Art>
);

export const MonitorUpArt: PromoArtComponent = ({ className }) => (
  <Art className={className}>
    <rect x="5" y="9" width="54" height="36" rx="5" />
    <path d="M24 57h16M32 45v12M32 36V19M24 26l8-8 8 8" />
  </Art>
);

export const ToolsArt: PromoArtComponent = ({ className }) => (
  <Art className={className}>
    <path d="M38.5 13.5a11 11 0 0 0 13 13L57 32 32 57a4.2 4.2 0 0 1-6-6l25-25" />
    <path d="M38.5 13.5 44 8a11 11 0 0 1 12 12l-5.5 5.5" />
    <path d="M9 9l4-4 13 13-4 4zM22 22l20 20M37 47l10-10 9 9a7 7 0 0 1-10 10z" />
  </Art>
);

export const RamArt: PromoArtComponent = ({ className }) => (
  <Art className={className}>
    <rect x="4" y="20" width="56" height="20" rx="3" />
    <rect x="10" y="25" width="8" height="10" rx="1.5" />
    <rect x="22" y="25" width="8" height="10" rx="1.5" />
    <rect x="34" y="25" width="8" height="10" rx="1.5" />
    <rect x="46" y="25" width="8" height="10" rx="1.5" />
    <path d="M10 40v6M16 40v6M22 40v6M36 40v6M42 40v6M48 40v6M54 40v6" />
  </Art>
);

export const FanArt: PromoArtComponent = ({ className }) => (
  <Art className={className}>
    <circle cx="32" cy="32" r="25" />
    {[0, 90, 180, 270].map((angle) => (
      <path key={angle} transform={`rotate(${angle} 32 32)`} d="M32 32c-1.6-7.5 1.1-14 7.5-16 3.8 4.8 2.7 11.8-7.5 16Z" />
    ))}
    <circle cx="32" cy="32" r="4" />
  </Art>
);

export const TowerArt: PromoArtComponent = ({ className }) => (
  <Art className={className}>
    <rect x="18" y="5" width="28" height="54" rx="4" />
    <rect x="23" y="12" width="9" height="40" rx="1.5" />
    <circle cx="39" cy="17" r="3.5" />
    <circle cx="39" cy="32" r="3.5" />
    <circle cx="39" cy="47" r="3.5" />
  </Art>
);

export const DesktopSetArt: PromoArtComponent = ({ className }) => (
  <Art className={className}>
    <rect x="3" y="9" width="38" height="26" rx="3" />
    <path d="M16 45h12M22 35v10" />
    <rect x="46" y="13" width="15" height="36" rx="2.5" />
    <circle cx="53.5" cy="22" r="3" />
    <path d="M50 41h7" />
  </Art>
);
